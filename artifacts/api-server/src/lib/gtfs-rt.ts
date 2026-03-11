/**
 * Minimal GTFS-RT protobuf decoder.
 * Only extracts vehicle positions and trip/route info.
 */

export interface VehicleRecord {
  id: string;
  routeId: string;
  lat: number;
  lng: number;
  bearing?: number;
  speed?: number;
  timestamp?: number;
  occupancy?: number;
}

function readVarint(buf: Buffer, pos: number): [bigint, number] {
  let result = 0n;
  let shift = 0n;
  while (pos < buf.length) {
    const byte = buf[pos++]!;
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) break;
    shift += 7n;
  }
  return [result, pos];
}

function readFixed32(buf: Buffer, pos: number): [number, number] {
  return [buf.readFloatLE(pos), pos + 4];
}

function readFixed64(buf: Buffer, pos: number): [bigint, number] {
  const lo = BigInt(buf.readUInt32LE(pos));
  const hi = BigInt(buf.readUInt32LE(pos + 4));
  return [(hi << 32n) | lo, pos + 8];
}

function readString(buf: Buffer, pos: number): [string, number] {
  const [len, newPos] = readVarint(buf, pos);
  const end = newPos + Number(len);
  return [buf.subarray(newPos, end).toString("utf8"), end];
}

function skipField(buf: Buffer, pos: number, wireType: number): number {
  switch (wireType) {
    case 0: {
      const [, newPos] = readVarint(buf, pos);
      return newPos;
    }
    case 1: {
      const [, newPos] = readFixed64(buf, pos);
      return newPos;
    }
    case 2: {
      const [len, newPos] = readVarint(buf, pos);
      return newPos + Number(len);
    }
    case 5: {
      const [, newPos] = readFixed32(buf, pos);
      return newPos;
    }
    default:
      return buf.length; // bail on unknown wire type
  }
}

function decodePosition(buf: Buffer): { lat: number; lng: number; bearing?: number; speed?: number } | null {
  let pos = 0;
  let lat: number | undefined;
  let lng: number | undefined;
  let bearing: number | undefined;
  let speed: number | undefined;

  while (pos < buf.length) {
    const [fieldNum, wireType, newPos] = (() => {
      const [v, p] = readVarint(buf, pos);
      return [Number(v >> 3n), Number(v & 7n), p];
    })();
    pos = newPos;

    if (wireType === 5) {
      const [val, p] = readFixed32(buf, pos);
      pos = p;
      if (fieldNum === 1) lat = val;
      else if (fieldNum === 2) lng = val;
      else if (fieldNum === 3) bearing = val;
      else if (fieldNum === 4) speed = val;
    } else {
      pos = skipField(buf, pos, wireType);
    }
  }

  if (lat !== undefined && lng !== undefined) return { lat, lng, bearing, speed };
  return null;
}

function decodeTripDescriptor(buf: Buffer): { routeId: string } {
  let pos = 0;
  let routeId = "";

  while (pos < buf.length) {
    const [v, p] = readVarint(buf, pos);
    const fieldNum = Number(v >> 3n);
    const wireType = Number(v & 7n);
    pos = p;

    if (wireType === 2) {
      const [val, nextPos] = readString(buf, pos);
      pos = nextPos;
      if (fieldNum === 5) routeId = val; // route_id is field 5
    } else {
      pos = skipField(buf, pos, wireType);
    }
  }
  return { routeId };
}

function decodeVehiclePosition(buf: Buffer): Partial<VehicleRecord> {
  let pos = 0;
  const rec: Partial<VehicleRecord> = {};

  while (pos < buf.length) {
    const [v, p] = readVarint(buf, pos);
    const fieldNum = Number(v >> 3n);
    const wireType = Number(v & 7n);
    pos = p;

    if (wireType === 2) {
      const [len, nextPos] = readVarint(buf, pos);
      const end = nextPos + Number(len);
      const subBuf = buf.subarray(nextPos, end);
      pos = end;

      if (fieldNum === 1) {
        // trip descriptor
        const { routeId } = decodeTripDescriptor(subBuf);
        if (routeId) rec.routeId = routeId;
      } else if (fieldNum === 5) {
        // position
        const position = decodePosition(subBuf);
        if (position) {
          rec.lat = position.lat;
          rec.lng = position.lng;
          rec.bearing = position.bearing;
          rec.speed = position.speed;
        }
      }
    } else if (wireType === 0) {
      const [val, nextPos] = readVarint(buf, pos);
      pos = nextPos;
      if (fieldNum === 9) rec.occupancy = Number(val); // occupancy_status
    } else if (wireType === 5) {
      const [, nextPos] = readFixed32(buf, pos);
      pos = nextPos;
    } else {
      pos = skipField(buf, pos, wireType);
    }
  }
  return rec;
}

function decodeFeedEntity(buf: Buffer): VehicleRecord | null {
  let pos = 0;
  let id = "";
  let vehicle: Partial<VehicleRecord> | null = null;

  while (pos < buf.length) {
    const [v, p] = readVarint(buf, pos);
    const fieldNum = Number(v >> 3n);
    const wireType = Number(v & 7n);
    pos = p;

    if (wireType === 2) {
      const [len, nextPos] = readVarint(buf, pos);
      const end = nextPos + Number(len);
      const subBuf = buf.subarray(nextPos, end);
      pos = end;

      if (fieldNum === 1) {
        id = subBuf.toString("utf8");
      } else if (fieldNum === 4) {
        vehicle = decodeVehiclePosition(subBuf);
      }
    } else {
      pos = skipField(buf, pos, wireType);
    }
  }

  if (vehicle && vehicle.lat !== undefined && vehicle.lng !== undefined) {
    return {
      id,
      routeId: vehicle.routeId ?? "",
      lat: vehicle.lat,
      lng: vehicle.lng,
      bearing: vehicle.bearing,
      speed: vehicle.speed,
      occupancy: vehicle.occupancy,
    };
  }
  return null;
}

export function decodeGtfsRtFeed(buffer: Buffer): VehicleRecord[] {
  const vehicles: VehicleRecord[] = [];
  let pos = 0;

  while (pos < buffer.length) {
    let fieldNum: number, wireType: number;
    try {
      const [v, p] = readVarint(buffer, pos);
      fieldNum = Number(v >> 3n);
      wireType = Number(v & 7n);
      pos = p;
    } catch {
      break;
    }

    if (wireType === 2) {
      let len: bigint;
      let nextPos: number;
      try {
        [len, nextPos] = readVarint(buffer, pos);
      } catch {
        break;
      }
      const end = nextPos + Number(len);
      if (end > buffer.length) break;

      const subBuf = buffer.subarray(nextPos, end);
      pos = end;

      if (fieldNum === 2) {
        // entity
        const vehicle = decodeFeedEntity(subBuf);
        if (vehicle) vehicles.push(vehicle);
      }
    } else {
      try {
        pos = skipField(buffer, pos, wireType);
      } catch {
        break;
      }
    }
  }

  return vehicles;
}

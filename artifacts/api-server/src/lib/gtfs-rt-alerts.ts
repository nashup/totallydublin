/**
 * Minimal GTFS-RT protobuf decoder for service Alerts.
 * GTFS-RT Alert fields:
 *   1  repeated TimeRange active_period
 *   5  repeated EntitySelector informed_entity
 *   6  Cause  cause  (enum / varint)
 *   7  Effect effect (enum / varint)
 *  10  TranslatedString header_text
 *  11  TranslatedString description_text
 *
 * EntitySelector fields:
 *   1  string agency_id
 *   2  string route_id
 *   3  int32  route_type
 *   5  string stop_id
 *
 * TranslatedString.Translation fields:
 *   1  string text
 *   2  string language
 */

export interface AlertInformedEntity {
  routeId?: string;
  stopId?: string;
  agencyId?: string;
}

export interface AlertRecord {
  id: string;
  effect: string;
  cause: string;
  headerText: string;
  descriptionText?: string;
  informedEntities: AlertInformedEntity[];
}

// ─── protobuf wire helpers ──────────────────────────────────────────────────

function readVarint(buf: Buffer, pos: number): [bigint, number] {
  let result = 0n, shift = 0n;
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
    case 0: return readVarint(buf, pos)[1];
    case 1: return readFixed64(buf, pos)[1];
    case 2: { const [len, np] = readVarint(buf, pos); return np + Number(len); }
    case 5: return readFixed32(buf, pos)[1];
    default: return buf.length;
  }
}

// ─── effect / cause enum mappings ──────────────────────────────────────────

const EFFECT: Record<number, string> = {
  1: "NO_SERVICE", 2: "REDUCED_SERVICE", 3: "SIGNIFICANT_DELAYS",
  4: "DETOUR", 5: "ADDITIONAL_SERVICE", 6: "MODIFIED_SERVICE",
  7: "OTHER_EFFECT", 8: "UNKNOWN_EFFECT", 9: "STOP_MOVED",
  10: "NO_EFFECT", 11: "ACCESSIBILITY_ISSUE",
};

const CAUSE: Record<number, string> = {
  1: "UNKNOWN_CAUSE", 2: "OTHER_CAUSE", 3: "TECHNICAL_PROBLEM",
  4: "STRIKE", 5: "DEMONSTRATION", 6: "ACCIDENT", 7: "HOLIDAY",
  8: "WEATHER", 9: "MAINTENANCE", 10: "CONSTRUCTION",
  11: "POLICE_ACTIVITY", 12: "MEDICAL_EMERGENCY",
};

// ─── sub-message decoders ──────────────────────────────────────────────────

function decodeTranslatedString(buf: Buffer): string {
  let pos = 0, text = "";
  while (pos < buf.length) {
    const [v, p] = readVarint(buf, pos);
    const fieldNum = Number(v >> 3n), wireType = Number(v & 7n);
    pos = p;
    if (wireType === 2) {
      const [len, np] = readVarint(buf, pos);
      const end = np + Number(len);
      const sub = buf.subarray(np, end);
      pos = end;
      if (fieldNum === 1) {
        // Translation sub-message — field 1 = text, field 2 = language
        let tpos = 0;
        while (tpos < sub.length) {
          const [tv, tp] = readVarint(sub, tpos);
          const tfn = Number(tv >> 3n), twt = Number(tv & 7n);
          tpos = tp;
          if (twt === 2) {
            const [tlen, tnp] = readVarint(sub, tpos);
            const tend = tnp + Number(tlen);
            const tval = sub.subarray(tnp, tend).toString("utf8");
            tpos = tend;
            if (tfn === 1 && !text) text = tval; // take first translation
          } else {
            tpos = skipField(sub, tpos, twt);
          }
        }
      }
    } else {
      pos = skipField(buf, pos, wireType);
    }
  }
  return text;
}

function decodeEntitySelector(buf: Buffer): AlertInformedEntity {
  let pos = 0;
  const entity: AlertInformedEntity = {};
  while (pos < buf.length) {
    const [v, p] = readVarint(buf, pos);
    const fieldNum = Number(v >> 3n), wireType = Number(v & 7n);
    pos = p;
    if (wireType === 2) {
      const [val, np] = readString(buf, pos);
      pos = np;
      if (fieldNum === 1) entity.agencyId = val;
      else if (fieldNum === 2) entity.routeId = val;
      else if (fieldNum === 5) entity.stopId = val;
    } else {
      pos = skipField(buf, pos, wireType);
    }
  }
  return entity;
}

function decodeAlert(buf: Buffer): Omit<AlertRecord, "id"> {
  let pos = 0;
  let effect = "UNKNOWN_EFFECT", cause = "UNKNOWN_CAUSE";
  let headerText = "", descriptionText: string | undefined;
  const informedEntities: AlertInformedEntity[] = [];

  while (pos < buf.length) {
    const [v, p] = readVarint(buf, pos);
    const fieldNum = Number(v >> 3n), wireType = Number(v & 7n);
    pos = p;

    if (wireType === 2) {
      const [len, np] = readVarint(buf, pos);
      const end = np + Number(len);
      const sub = buf.subarray(np, end);
      pos = end;
      if (fieldNum === 5) informedEntities.push(decodeEntitySelector(sub));
      else if (fieldNum === 10) headerText = decodeTranslatedString(sub);
      else if (fieldNum === 11) descriptionText = decodeTranslatedString(sub);
    } else if (wireType === 0) {
      const [val, np] = readVarint(buf, pos);
      pos = np;
      if (fieldNum === 6) cause = CAUSE[Number(val)] ?? "UNKNOWN_CAUSE";
      else if (fieldNum === 7) effect = EFFECT[Number(val)] ?? "UNKNOWN_EFFECT";
    } else {
      pos = skipField(buf, pos, wireType);
    }
  }

  return { effect, cause, headerText, descriptionText, informedEntities };
}

// ─── top-level feed decoder ────────────────────────────────────────────────

function decodeFeedEntity(buf: Buffer): AlertRecord | null {
  let pos = 0, id = "";
  let alert: Omit<AlertRecord, "id"> | null = null;

  while (pos < buf.length) {
    const [v, p] = readVarint(buf, pos);
    const fieldNum = Number(v >> 3n), wireType = Number(v & 7n);
    pos = p;

    if (wireType === 2) {
      const [len, np] = readVarint(buf, pos);
      const end = np + Number(len);
      const sub = buf.subarray(np, end);
      pos = end;
      if (fieldNum === 1) id = sub.toString("utf8");
      else if (fieldNum === 5) alert = decodeAlert(sub); // alert field = 5 in FeedEntity
    } else {
      pos = skipField(buf, pos, wireType);
    }
  }

  if (alert && alert.headerText) {
    return { id, ...alert };
  }
  return null;
}

export function decodeGtfsRtAlertsFeed(buffer: Buffer): AlertRecord[] {
  const alerts: AlertRecord[] = [];
  let pos = 0;

  while (pos < buffer.length) {
    let fieldNum: number, wireType: number;
    try {
      const [v, p] = readVarint(buffer, pos);
      fieldNum = Number(v >> 3n);
      wireType = Number(v & 7n);
      pos = p;
    } catch { break; }

    if (wireType === 2) {
      let len: bigint, nextPos: number;
      try {
        [len, nextPos] = readVarint(buffer, pos);
      } catch { break; }
      const end = nextPos + Number(len);
      if (end > buffer.length) break;
      const sub = buffer.subarray(nextPos, end);
      pos = end;
      if (fieldNum === 2) { // entity
        const alert = decodeFeedEntity(sub);
        if (alert) alerts.push(alert);
      }
    } else {
      try { pos = skipField(buffer, pos, wireType); } catch { break; }
    }
  }

  return alerts;
}

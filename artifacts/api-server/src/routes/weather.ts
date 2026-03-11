import { Router, type IRouter } from "express";
import { GetWeatherResponse } from "@workspace/api-zod";

const router: IRouter = Router();

const DUBLIN_LAT = 53.3498;
const DUBLIN_LON = -6.2603;

function formatTime(timestamp: number): string {
  return new Date(timestamp * 1000).toISOString();
}

router.get("/weather", async (_req, res) => {
  const apiKey = process.env["OPENWEATHER_API_KEY"];
  if (!apiKey) {
    res.status(500).json({ error: "OPENWEATHER_API_KEY not configured" });
    return;
  }

  try {
    const [currentRes, forecastRes] = await Promise.all([
      fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${DUBLIN_LAT}&lon=${DUBLIN_LON}&appid=${apiKey}&units=metric`
      ),
      fetch(
        `https://api.openweathermap.org/data/2.5/forecast?lat=${DUBLIN_LAT}&lon=${DUBLIN_LON}&appid=${apiKey}&units=metric&cnt=24`
      ),
    ]);

    if (!currentRes.ok || !forecastRes.ok) {
      throw new Error("Failed to fetch weather data");
    }

    const current = await currentRes.json() as any;
    const forecast = await forecastRes.json() as any;

    const data = GetWeatherResponse.parse({
      current: {
        temperature: current.main.temp,
        feelsLike: current.main.feels_like,
        humidity: current.main.humidity,
        windSpeed: current.wind.speed,
        windDirection: current.wind.deg ?? 0,
        description: current.weather[0].description,
        icon: current.weather[0].icon,
        visibility: current.visibility ?? 10000,
        pressure: current.main.pressure,
        sunrise: formatTime(current.sys.sunrise),
        sunset: formatTime(current.sys.sunset),
      },
      forecast: forecast.list.map((item: any) => ({
        time: item.dt_txt,
        temperature: item.main.temp,
        feelsLike: item.main.feels_like,
        description: item.weather[0].description,
        icon: item.weather[0].icon,
        precipitation: item.pop ?? 0,
        windSpeed: item.wind.speed,
      })),
    });

    res.json(data);
  } catch (err) {
    console.error("Weather fetch error:", err);
    res.status(500).json({ error: "Failed to fetch weather data" });
  }
});

export default router;

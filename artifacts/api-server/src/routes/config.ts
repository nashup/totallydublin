import { Router, type IRouter } from "express";
import { GetConfigResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/config", (_req, res) => {
  const apiKey = process.env["GOOGLE_API_KEY"] ?? "";
  const data = GetConfigResponse.parse({ googleMapsApiKey: apiKey });
  res.json(data);
});

export default router;

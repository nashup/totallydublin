import { Router, type IRouter } from "express";
import healthRouter from "./health";
import configRouter from "./config";
import weatherRouter from "./weather";
import transportRouter from "./transport";
import vehiclesRouter from "./vehicles";
import alertsRouter from "./alerts";
import eventsRouter from "./events";
import trafficRouter from "./traffic";
import directionsRouter from "./directions";
import routeStatsRouter from "./route-stats";
import reliabilityRouter from "./reliability";

const router: IRouter = Router();

router.use(healthRouter);
router.use(configRouter);
router.use(weatherRouter);
router.use(transportRouter);
router.use(vehiclesRouter);
router.use(alertsRouter);
router.use(eventsRouter);
router.use(trafficRouter);
router.use(directionsRouter);
router.use(routeStatsRouter);
router.use(reliabilityRouter);

export default router;

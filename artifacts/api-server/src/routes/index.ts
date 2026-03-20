import { Router, type IRouter } from "express";
import healthRouter from "./health";
import edenRouter from "./eden";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/eden", edenRouter);
router.use("/admin", adminRouter);

export default router;

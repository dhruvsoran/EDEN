import { Router, type IRouter } from "express";
import healthRouter from "./health";
import edenRouter from "./eden";
import adminRouter from "./admin";
import guestRouter from "./guest";
import { studentPapersRouter, adminPapersRouter } from "./papers";
import { blogPublicRouter, blogAdminRouter } from "./blogs";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/eden", edenRouter);
router.use("/eden", studentPapersRouter);
router.use("/eden", blogPublicRouter);
router.use("/admin", adminRouter);
router.use("/admin", adminPapersRouter);
router.use("/admin", blogAdminRouter);
router.use("/guest", guestRouter);

export default router;

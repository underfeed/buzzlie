import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import topicsRouter from "./topics";
import settingsRouter from "./settings";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/users/me", settingsRouter);
router.use("/users", usersRouter);
router.use("/topics", topicsRouter);

export default router;

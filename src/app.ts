import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import cookieParser from "cookie-parser";
import Logger from "./core/Logger.js";
import { AppError } from "./core/AppError.js";
import { InternalError, PayloadTooLargeError } from "./core/CustomError.js";
import authRouter from "./modules/auth/auth.route.js";
import departmentRouter from "./modules/department/department.route.js";
import studentsRouter from "./modules/students/students.route.js";
import courseRouter from "./modules/course/course.route.js";
import mezmurRouter from "./modules/mezmur/mezmur.route.js";
import libraryRouter from "./modules/library/library.route.js";
import announcementsRouter from "./modules/announcements/announcements.route.js";

const app = express();

app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));

app.use("/api/auth", authRouter);
app.use("/api/departments", departmentRouter);
app.use("/api/students", studentsRouter);
app.use("/api/courses", courseRouter)
app.use("/api/mezmur", mezmurRouter)
app.use("/api/v1", mezmurRouter)
app.use("/api/v1", libraryRouter)
app.use("/api/v1", announcementsRouter)

app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      Logger.error(
        String(err.statusCode) +
          " " +
          req.method +
          " " +
          req.originalUrl +
          ": " +
          err.message,
      );
      if (err.stack) Logger.error(err.stack);
    }
    AppError.handle(err, res);
    return;
  }
  if (
    typeof err === "object" &&
    err !== null &&
    "type" in err &&
    err.type === "entity.too.large"
  ) {
    AppError.handle(new PayloadTooLargeError(), res);
    return;
  }
  Logger.error("Unhandled error " + req.method + " " + req.originalUrl, err);
  AppError.handle(new InternalError(), res);
});

export default app;

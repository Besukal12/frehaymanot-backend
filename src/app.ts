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
import attendanceRouter from "./modules/attendance/attendance.route.js";
import dutiesRouter from "./modules/duties/duties.route.js";
import eventsRouter from "./modules/events/events.route.js";
import financeRouter from "./modules/finance/finance.route.js";

const app = express();

app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/departments", departmentRouter);
app.use("/api/v1/students", studentsRouter);
app.use("/api/v1", courseRouter);
app.use("/api/v1", mezmurRouter);
app.use("/api/v1/library", libraryRouter);
app.use("/api/v1/announcements", announcementsRouter);
app.use("/api/v1/attendance", attendanceRouter);
app.use("/api/v1", dutiesRouter);
app.use("/api/v1", eventsRouter);
app.use("/api/v1", financeRouter);

app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({ status: "ok", version: "v1" });
});

export default app;

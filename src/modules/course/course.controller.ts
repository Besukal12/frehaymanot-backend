import type { Request, Response } from "express";
import { z } from "zod";
import { UnauthorizedError } from "../../core/CustomError.js";
import { ClassType } from "../../generated/prisma/enums.js";
import { validationError } from "../auth/auth.service.js";
import {
  ClassIdSchema,
  CourseEnrollmentIdSchema,
  CourseSeasonIdSchema,
  CreateClassSchema,
  CreateCourseEnrollmentSchema,
  CreateCourseSeasonSchema,
  CreateMezmurEnrollmentSchema,
  UpdateCourseClassSchema,
  UpdateCourseEnrollmentSchema,
  UpdateCourseSeasonSchema,
  UpdateMezmurClassSchema,
  UpdateMezmurEnrollmentSchema,
} from "./course.schema.js";
import * as courseService from "./course.service.js";

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw validationError(parsed.error.issues);
  return parsed.data;
}

function getActorId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError("Authentication required.");
  return req.auth.userId;
}

function parseClassId(req: Request): number {
  return parse(ClassIdSchema, req.params.classId);
}

function parseSeasonId(req: Request): number {
  return parse(CourseSeasonIdSchema, req.params.seasonId);
}

function parseEnrollmentId(req: Request): string {
  return parse(CourseEnrollmentIdSchema, req.params.enrollmentId);
}

function parseStudentId(req: Request): string {
  return parse(z.uuid(), req.params.studentId);
}

export async function ListCourseClasses(_req: Request, res: Response) {
  const classes = await courseService.listClasses(ClassType.COURSE);
  return res.status(200).json({ message: "Course classes listed.", classes });
}

export async function ListMezmurClasses(_req: Request, res: Response) {
  const classes = await courseService.listClasses(ClassType.MEZMUR);
  return res.status(200).json({ message: "Mezmur classes listed.", classes });
}

export async function CreateCourseClass(req: Request, res: Response) {
  const data = parse(CreateClassSchema, req.body);
  const created = await courseService.createClass(ClassType.COURSE, data);
  return res
    .status(201)
    .json({ message: "Class created successfully.", class: created });
}

export async function CreateMezmurClass(req: Request, res: Response) {
  const data = parse(CreateClassSchema, req.body);
  const created = await courseService.createClass(ClassType.MEZMUR, data);
  return res
    .status(201)
    .json({ message: "Class created successfully.", class: created });
}

export async function GetCourseClass(req: Request, res: Response) {
  const classData = await courseService.getClass(
    parseClassId(req),
    ClassType.COURSE,
  );
  return res
    .status(200)
    .json({ message: "Course class retrieved.", class: classData });
}

export async function GetMezmurClass(req: Request, res: Response) {
  const classData = await courseService.getClass(
    parseClassId(req),
    ClassType.MEZMUR,
  );
  return res
    .status(200)
    .json({ message: "Mezmur class retrieved.", class: classData });
}

export async function UpdateCourseClass(req: Request, res: Response) {
  const data = parse(UpdateCourseClassSchema, req.body);
  const updated = await courseService.updateCourseClass(
    parseClassId(req),
    data,
  );
  return res
    .status(200)
    .json({ message: "Course class updated successfully.", class: updated });
}

export async function UpdateMezmurClass(req: Request, res: Response) {
  const data = parse(UpdateMezmurClassSchema, req.body);
  const updated = await courseService.updateMezmurClass(
    parseClassId(req),
    data,
  );
  return res
    .status(200)
    .json({ message: "Mezmur class updated successfully.", class: updated });
}

export async function ListCourseSeasons(_req: Request, res: Response) {
  const seasons = await courseService.listCourseSeasons();
  return res.status(200).json({ message: "Course seasons listed.", seasons });
}

export async function CreateCourseSeason(req: Request, res: Response) {
  const data = parse(CreateCourseSeasonSchema, req.body);
  const season = await courseService.createCourseSeason(data);
  return res
    .status(201)
    .json({ message: "Course season created successfully.", season });
}

export async function GetCourseSeason(req: Request, res: Response) {
  const season = await courseService.getCourseSeason(parseSeasonId(req));
  return res.status(200).json({ message: "Course season retrieved.", season });
}

export async function UpdateCourseSeason(req: Request, res: Response) {
  const data = parse(UpdateCourseSeasonSchema, req.body);
  const season = await courseService.updateCourseSeason(
    parseSeasonId(req),
    data,
  );
  return res
    .status(200)
    .json({ message: "Course season updated successfully.", season });
}

export async function ListStudentCourseEnrollments(
  req: Request,
  res: Response,
) {
  const enrollments = await courseService.listStudentEnrollments(
    parseStudentId(req),
    ClassType.COURSE,
  );
  return res
    .status(200)
    .json({ message: "Course enrollments listed.", enrollments });
}

export async function ListStudentMezmurEnrollments(
  req: Request,
  res: Response,
) {
  const enrollments = await courseService.listStudentEnrollments(
    parseStudentId(req),
    ClassType.MEZMUR,
  );
  return res
    .status(200)
    .json({ message: "Mezmur enrollments listed.", enrollments });
}

export async function CreateCourseEnrollment(req: Request, res: Response) {
  const data = parse(CreateCourseEnrollmentSchema, req.body);
  const enrollment = await courseService.createCourseEnrollment(
    parseStudentId(req),
    getActorId(req),
    data,
  );
  return res
    .status(201)
    .json({ message: "Course enrollment created successfully.", enrollment });
}

export async function CreateMezmurEnrollment(req: Request, res: Response) {
  const data = parse(CreateMezmurEnrollmentSchema, req.body);
  const enrollment = await courseService.createMezmurEnrollment(
    parseStudentId(req),
    getActorId(req),
    data,
  );
  return res
    .status(201)
    .json({ message: "Mezmur enrollment created successfully.", enrollment });
}

export async function UpdateCourseEnrollment(req: Request, res: Response) {
  const data = parse(UpdateCourseEnrollmentSchema, req.body);
  const enrollment = await courseService.updateCourseEnrollment(
    parseEnrollmentId(req),
    getActorId(req),
    data,
  );
  return res.status(200).json({
    message:
      data.action === "END"
        ? "Enrollment ended successfully."
        : "Enrollment transferred successfully.",
    enrollment,
  });
}

export async function UpdateMezmurEnrollment(req: Request, res: Response) {
  const data = parse(UpdateMezmurEnrollmentSchema, req.body);
  const enrollment = await courseService.updateMezmurEnrollment(
    parseEnrollmentId(req),
    getActorId(req),
    data,
  );
  return res.status(200).json({
    message:
      data.action === "END"
        ? "Enrollment ended successfully."
        : "Enrollment transferred successfully.",
    enrollment,
  });
}

import type { Request, Response } from "express";
import { Prisma } from "../../generated/prisma/client.js";
import {
  AnnouncementAudience,
  ClassType,
  ContentStatus,
  DepartmentRole,
  EnrollmentStatus,
  UserStatus,
} from "../../generated/prisma/enums.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../core/CustomError.js";
import Logger from "../../core/Logger.js";
import { prisma } from "../../config/prisma.js";
import { validationError } from "../auth/auth.service.js";
import {
  AnnouncementIdSchema,
  AnnouncementImageIdSchema,
  CreateAnnouncementSchema,
  ListAnnouncementsQuerySchema,
  UpdateAnnouncementSchema,
} from "./announcements.schema.js";
import {
  deleteAnnouncementImages,
  uploadAnnouncementImages,
} from "./announcements.storage.js";
import {
  sendAnnouncementPush,
  type AnnouncementPushSummary,
} from "./announcements.push.js";

const MAX_IMAGES_PER_ANNOUNCEMENT = 5;

const announcementSelect = {
  id: true,
  title: true,
  body: true,
  audience: true,
  targetClassIds: true,
  status: true,
  publishedAt: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
  images: {
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      imageUrl: true,
      sortOrder: true,
      createdAt: true,
    },
  },
} as const;

type AnnouncementAccess = {
  userId: string;
  canManage: boolean;
  enrollments: { classId: number; track: ClassType }[];
};

function hasPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

function getActorId(req: Request): string {
  const userId = req.auth?.userId;
  if (!userId) throw new UnauthorizedError("Authentication required.");
  return userId;
}

function getUploadedFiles(req: Request): Express.Multer.File[] {
  return Array.isArray(req.files) ? req.files : [];
}

async function getAnnouncementAccess(
  req: Request,
): Promise<AnnouncementAccess> {
  const userId = getActorId(req);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      status: true,
      isSuperAdmin: true,
      departmentRole: {
        select: {
          role: true,
          department: { select: { isActive: true } },
        },
      },
      student: {
        select: {
          enrollments: {
            where: { status: EnrollmentStatus.ACTIVE },
            select: { classId: true, track: true },
          },
        },
      },
    },
  });

  if (!user || user.status !== UserStatus.ACTIVE) {
    throw new UnauthorizedError("An active account is required.");
  }

  const activeRole = user.departmentRole?.department.isActive
    ? user.departmentRole.role
    : undefined;
  const canManage =
    user.isSuperAdmin ||
    activeRole === DepartmentRole.ADMIN ||
    activeRole === DepartmentRole.STAFF;

  if (!canManage && !user.student) {
    throw new ForbiddenError("Announcement access is restricted to app users.");
  }

  return {
    userId,
    canManage,
    enrollments: user.student?.enrollments ?? [],
  };
}

function studentAudienceConditions(
  enrollments: AnnouncementAccess["enrollments"],
): Prisma.AnnouncementWhereInput[] {
  const conditions: Prisma.AnnouncementWhereInput[] = [
    { audience: AnnouncementAudience.EVERYONE },
  ];
  const tracks = new Set(enrollments.map((enrollment) => enrollment.track));
  const classIds = [
    ...new Set(enrollments.map((enrollment) => enrollment.classId)),
  ];

  if (tracks.has(ClassType.COURSE)) {
    conditions.push({ audience: AnnouncementAudience.COURSE });
  }
  if (tracks.has(ClassType.MEZMUR)) {
    conditions.push({ audience: AnnouncementAudience.MEZMUR });
  }
  if (tracks.size > 0) {
    conditions.push({ audience: AnnouncementAudience.BOTH_DEPARTMENTS });
  }
  if (classIds.length > 0) {
    conditions.push({
      audience: AnnouncementAudience.SPECIFIC_CLASSES,
      targetClassIds: { hasSome: classIds },
    });
  }

  return conditions;
}

async function validateClassIds(classIds: number[]): Promise<void> {
  if (classIds.length === 0) return;

  const count = await prisma.class.count({
    where: { id: { in: classIds }, isActive: true },
  });
  if (count !== classIds.length) {
    throw new BadRequestError(
      "One or more selected classes do not exist or are inactive.",
    );
  }
}

function validateAudienceTargets(
  audience: AnnouncementAudience,
  classIds: number[],
): void {
  if (
    audience === AnnouncementAudience.SPECIFIC_CLASSES &&
    classIds.length === 0
  ) {
    throw new BadRequestError(
      "Choose at least one class for a SPECIFIC_CLASSES announcement.",
    );
  }
  if (
    audience !== AnnouncementAudience.SPECIFIC_CLASSES &&
    classIds.length > 0
  ) {
    throw new BadRequestError(
      "Class IDs are only allowed for SPECIFIC_CLASSES.",
    );
  }
}

export async function ListAnnouncements(req: Request, res: Response) {
  const parsed = ListAnnouncementsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw validationError(parsed.error.issues);

  const access = await getAnnouncementAccess(req);
  const { page, limit, search, audience, status } = parsed.data;
  const where: Prisma.AnnouncementWhereInput = {
    ...(access.canManage
      ? status === undefined
        ? {}
        : { status }
      : {
          status: ContentStatus.PUBLISHED,
          OR: studentAudienceConditions(access.enrollments),
        }),
    ...(audience === undefined ? {} : { audience }),
    ...(search
      ? { title: { contains: search, mode: "insensitive" } }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.announcement.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: announcementSelect,
    }),
    prisma.announcement.count({ where }),
  ]);

  res.status(200).json({
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function GetAnnouncement(req: Request, res: Response) {
  const parsedId = AnnouncementIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);
  const access = await getAnnouncementAccess(req);

  const announcement = await prisma.announcement.findFirst({
    where: {
      id: parsedId.data,
      ...(access.canManage
        ? {}
        : {
            status: ContentStatus.PUBLISHED,
            OR: studentAudienceConditions(access.enrollments),
          }),
    },
    select: announcementSelect,
  });
  if (!announcement) throw new NotFoundError("Announcement not found.");

  res.status(200).json(announcement);
}

export async function CreateAnnouncement(req: Request, res: Response) {
  const parsed = CreateAnnouncementSchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);
  const files = getUploadedFiles(req);
  if (files.length > MAX_IMAGES_PER_ANNOUNCEMENT) {
    throw new BadRequestError(
      `An announcement can have at most ${MAX_IMAGES_PER_ANNOUNCEMENT} images.`,
    );
  }

  validateAudienceTargets(parsed.data.audience, parsed.data.targetClassIds);
  await validateClassIds(parsed.data.targetClassIds);
  const uploadedImages = await uploadAnnouncementImages(files);

  const announcement = await (async () => {
    try {
      return await prisma.announcement.create({
        data: {
          title: parsed.data.title,
          body: parsed.data.body,
          audience: parsed.data.audience,
          targetClassIds: parsed.data.targetClassIds,
          status: ContentStatus.DRAFT,
          createdById: getActorId(req),
          ...(uploadedImages.length > 0
            ? {
                images: {
                  create: uploadedImages.map((image, sortOrder) => ({
                    ...image,
                    sortOrder,
                  })),
                },
              }
            : {}),
        },
        select: announcementSelect,
      });
    } catch (error) {
      await deleteAnnouncementImages(
        uploadedImages.map((image) => image.imageStorageKey),
      );
      throw error;
    }
  })();

  res.status(201).json(announcement);
}

export async function UpdateAnnouncement(req: Request, res: Response) {
  const parsedId = AnnouncementIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);
  const parsed = UpdateAnnouncementSchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);
  const files = getUploadedFiles(req);
  if (
    !Object.values(parsed.data).some((value) => value !== undefined) &&
    files.length === 0
  ) {
    throw new BadRequestError(
      "Provide announcement fields or at least one image.",
    );
  }
  if (files.length > MAX_IMAGES_PER_ANNOUNCEMENT) {
    throw new BadRequestError(
      `An announcement can have at most ${MAX_IMAGES_PER_ANNOUNCEMENT} images.`,
    );
  }

  const existing = await prisma.announcement.findUnique({
    where: { id: parsedId.data },
    select: {
      status: true,
      audience: true,
      targetClassIds: true,
    },
  });
  if (!existing) throw new NotFoundError("Announcement not found.");
  if (existing.status !== ContentStatus.DRAFT) {
    throw new ConflictError("Only draft announcements can be edited.");
  }

  const finalAudience = parsed.data.audience ?? existing.audience;
  const finalClassIds = parsed.data.targetClassIds ?? existing.targetClassIds;
  validateAudienceTargets(finalAudience, finalClassIds);
  await validateClassIds(finalClassIds);

  const currentImageCount = await prisma.announcementImage.count({
    where: { announcementId: parsedId.data },
  });
  if (currentImageCount + files.length > MAX_IMAGES_PER_ANNOUNCEMENT) {
    throw new BadRequestError(
      `An announcement can have at most ${MAX_IMAGES_PER_ANNOUNCEMENT} images.`,
    );
  }

  const uploadedImages = await uploadAnnouncementImages(files);
  const announcement = await (async () => {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const current = await tx.announcement.findUnique({
            where: { id: parsedId.data },
            select: { status: true },
          });
          if (!current) throw new NotFoundError("Announcement not found.");
          if (current.status !== ContentStatus.DRAFT) {
            throw new ConflictError("Only draft announcements can be edited.");
          }

          const imageCount = await tx.announcementImage.count({
            where: { announcementId: parsedId.data },
          });
          if (
            imageCount + uploadedImages.length >
            MAX_IMAGES_PER_ANNOUNCEMENT
          ) {
            throw new BadRequestError(
              `An announcement can have at most ${MAX_IMAGES_PER_ANNOUNCEMENT} images.`,
            );
          }

          return tx.announcement.update({
            where: { id: parsedId.data },
            data: {
              ...parsed.data,
              ...(uploadedImages.length > 0
                ? {
                    images: {
                      create: uploadedImages.map((image, sortOrder) => ({
                        ...image,
                        sortOrder: imageCount + sortOrder,
                      })),
                    },
                  }
                : {}),
            },
            select: announcementSelect,
          });
        },
        { isolationLevel: "Serializable" },
      );
    } catch (error) {
      await deleteAnnouncementImages(
        uploadedImages.map((image) => image.imageStorageKey),
      );
      if (hasPrismaErrorCode(error, "P2034")) {
        throw new ConflictError(
          "Announcement changed while it was being updated. Please retry.",
        );
      }
      throw error;
    }
  })();

  res.status(200).json(announcement);
}

export async function DeleteAnnouncementImage(req: Request, res: Response) {
  const parsedAnnouncementId = AnnouncementIdSchema.safeParse(
    req.params.id,
  );
  if (!parsedAnnouncementId.success) {
    throw validationError(parsedAnnouncementId.error.issues);
  }
  const parsedImageId = AnnouncementImageIdSchema.safeParse(
    req.params.imageId,
  );
  if (!parsedImageId.success) {
    throw validationError(parsedImageId.error.issues);
  }

  const image = await prisma.$transaction(
    async (tx) => {
      const announcement = await tx.announcement.findUnique({
        where: { id: parsedAnnouncementId.data },
        select: { status: true },
      });
      if (!announcement) throw new NotFoundError("Announcement not found.");
      if (announcement.status !== ContentStatus.DRAFT) {
        throw new ConflictError(
          "Images can only be removed from draft announcements.",
        );
      }

      const existingImage = await tx.announcementImage.findFirst({
        where: {
          id: parsedImageId.data,
          announcementId: parsedAnnouncementId.data,
        },
        select: { id: true, imageStorageKey: true },
      });
      if (!existingImage) {
        throw new NotFoundError("Announcement image not found.");
      }

      await tx.announcementImage.delete({
        where: { id: existingImage.id },
      });
      return existingImage;
    },
    { isolationLevel: "Serializable" },
  );

  await deleteAnnouncementImages([image.imageStorageKey]);
  res.status(200).json({ message: "Announcement image removed." });
}

export async function PublishAnnouncement(req: Request, res: Response) {
  const parsedId = AnnouncementIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);

  const result = await prisma.$transaction(async (tx) => {
    const current = await tx.announcement.findUnique({
      where: { id: parsedId.data },
      select: announcementSelect,
    });
    if (!current) throw new NotFoundError("Announcement not found.");
    if (current.status === ContentStatus.PUBLISHED) {
      return { announcement: current, shouldNotify: false };
    }
    if (current.status !== ContentStatus.DRAFT) {
      throw new ConflictError("Only draft announcements can be published.");
    }

    const update = await tx.announcement.updateMany({
      where: { id: parsedId.data, status: ContentStatus.DRAFT },
      data: {
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date(),
      },
    });

    if (update.count === 0) {
      const latest = await tx.announcement.findUnique({
        where: { id: parsedId.data },
        select: announcementSelect,
      });
      if (latest?.status === ContentStatus.PUBLISHED) {
        return { announcement: latest, shouldNotify: false };
      }
      throw new ConflictError("Announcement is no longer a draft.");
    }

    const announcement = await tx.announcement.findUnique({
      where: { id: parsedId.data },
      select: announcementSelect,
    });
    if (!announcement) throw new NotFoundError("Announcement not found.");
    return { announcement, shouldNotify: true };
  });

  let pushNotifications:
    | (AnnouncementPushSummary & { status: string })
    | {
        status: string;
        attempted: number;
        acceptedByProvider: number;
        failed: number;
      };

  if (!result.shouldNotify) {
    pushNotifications = {
      status: "ALREADY_PUBLISHED",
      attempted: 0,
      acceptedByProvider: 0,
      failed: 0,
    };
  } else {
    try {
      const summary = await sendAnnouncementPush(result.announcement);
      pushNotifications = {
        ...summary,
        status:
          summary.failed > 0
            ? summary.acceptedByProvider > 0
              ? "PARTIAL"
              : "FAILED"
            : summary.attempted > 0
              ? "PROVIDER_ACCEPTED"
              : "NO_RECIPIENTS",
      };
    } catch (error) {
      Logger.error(
        `Announcement ${parsedId.data} was published but notification delivery failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      pushNotifications = {
        status: "FAILED",
        attempted: 0,
        acceptedByProvider: 0,
        failed: 1,
      };
    }
  }

  res.status(200).json({
    announcement: result.announcement,
    pushNotifications,
  });
}

export async function ArchiveAnnouncement(req: Request, res: Response) {
  const parsedId = AnnouncementIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);

  const existing = await prisma.announcement.findUnique({
    where: { id: parsedId.data },
    select: { status: true },
  });
  if (!existing) throw new NotFoundError("Announcement not found.");

  const announcement =
    existing.status === ContentStatus.ARCHIVED
      ? await prisma.announcement.findUnique({
          where: { id: parsedId.data },
          select: announcementSelect,
        })
      : await prisma.announcement.update({
          where: { id: parsedId.data },
          data: { status: ContentStatus.ARCHIVED },
          select: announcementSelect,
        });

  if (!announcement) throw new NotFoundError("Announcement not found.");
  res.status(200).json(announcement);
}
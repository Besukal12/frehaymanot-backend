import { z } from "zod";
import Logger from "../../core/Logger.js";
import {
  AnnouncementAudience,
  ClassType,
  EnrollmentStatus,
  UserStatus,
} from "../../generated/prisma/enums.js";
import { prisma } from "../../config/prisma.js";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_BATCH_SIZE = 100;
const ExpoTicketResponseSchema = z.object({
  data: z.array(z.object({ status: z.enum(["ok", "error"]) })),
});

export type AnnouncementPushSummary = {
  attempted: number;
  acceptedByProvider: number;
  failed: number;
};

function getEnrollmentFilter(
  audience: AnnouncementAudience,
  targetClassIds: number[],
) {
  switch (audience) {
    case AnnouncementAudience.COURSE:
      return { track: ClassType.COURSE };
    case AnnouncementAudience.MEZMUR:
      return { track: ClassType.MEZMUR };
    case AnnouncementAudience.BOTH_DEPARTMENTS:
      return { track: { in: [ClassType.COURSE, ClassType.MEZMUR] } };
    case AnnouncementAudience.SPECIFIC_CLASSES:
      return { classId: { in: targetClassIds } };
    case AnnouncementAudience.EVERYONE:
      return undefined;
  }
}

export async function sendAnnouncementPush(
  announcement: {
    id: number;
    title: string;
    body: string;
    audience: AnnouncementAudience;
    targetClassIds: number[];
  },
): Promise<AnnouncementPushSummary> {
  const enrollmentFilter = getEnrollmentFilter(
    announcement.audience,
    announcement.targetClassIds,
  );
  const users: { expoPushToken: string | null }[] = await prisma.user.findMany({
    where: {
      status: UserStatus.ACTIVE,
      expoPushToken: { not: null },
      ...(enrollmentFilter
        ? {
            student: {
              is: {
                enrollments: {
                  some: {
                    status: EnrollmentStatus.ACTIVE,
                    ...enrollmentFilter,
                  },
                },
              },
            },
          }
        : {}),
    },
    select: { expoPushToken: true },
  });
  const tokens = [
    ...new Set(
      users
        .map((user) => user.expoPushToken)
        .filter((token): token is string => token !== null),
    ),
  ];
  const bodyCharacters = Array.from(announcement.body);
  const pushBody =
    bodyCharacters.length > 512
      ? `${bodyCharacters.slice(0, 509).join("")}...`
      : announcement.body;

  let acceptedByProvider = 0;
  let failed = 0;

  for (let start = 0; start < tokens.length; start += EXPO_BATCH_SIZE) {
    const batch = tokens.slice(start, start + EXPO_BATCH_SIZE);
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          batch.map((to) => ({
            to,
            title: announcement.title,
            body: pushBody,
            sound: "default",
            data: { announcementId: announcement.id },
          })),
        ),
      });

      if (!response.ok) {
        throw new Error(`Expo returned HTTP ${response.status}.`);
      }

      const parsed = ExpoTicketResponseSchema.safeParse(
        await response.json(),
      );
      if (!parsed.success || parsed.data.data.length !== batch.length) {
        throw new Error("Expo returned an invalid push ticket response.");
      }

      const failedInBatch = parsed.data.data.filter(
        (ticket) => ticket.status === "error",
      ).length;
      for (const ticket of parsed.data.data) {
        if (ticket.status === "ok") acceptedByProvider += 1;
        else failed += 1;
      }
      if (failedInBatch > 0) {
        Logger.error(
          `Announcement ${announcement.id} had ${failedInBatch} rejected Expo push tickets.`,
        );
      }
    } catch (error) {
      failed += batch.length;
      Logger.error(
        `Announcement ${announcement.id} push batch failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  return {
    attempted: tokens.length,
    acceptedByProvider,
    failed,
  };
}

"use server";

import { revalidatePath } from "next/cache";
import { collectionDeepKneeFlexionProtocol } from "@/db/mongodb/mongodb";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export async function getTodayUtcKey() {
    return new Date().toISOString().slice(0, 10);
}

export async function getKneeFlexionLog(date?: string) {
    const safeDate =
        date && DATE_REGEX.test(date) ? date : await getTodayUtcKey();

    const doc = await collectionDeepKneeFlexionProtocol.findOne(
        { date: safeDate },
        { projection: { _id: 0, date: 1, completed: 1 } }
    );

    return {
        date: safeDate,
        completed: doc?.completed ?? {},
    };
}

export async function saveKneeFlexionLog(
    date: string,
    rawCompleted: Record<string, boolean>
) {
    const safeDate = DATE_REGEX.test(date) ? date : await getTodayUtcKey();

    const completed: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(rawCompleted)) {
        if (typeof value === "boolean") {
            completed[key] = value;
        }
    }

    await collectionDeepKneeFlexionProtocol.updateOne(
        { date: safeDate },
        {
            $set: {
                date: safeDate,
                completed,
                updatedAt: new Date(),
            },
        },
        { upsert: true }
    );

    revalidatePath("/knee-protocol");
    return { date: safeDate, completed };
}
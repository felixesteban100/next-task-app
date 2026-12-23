import type { Metadata } from "next";
import { KneeFlexionProtocol } from "@/components/knee-flexion-protocol";
import { getKneeFlexionLog, getTodayUtcKey } from "@/app/actions/knee-flexion";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Deep Knee Flexion Routine",
    description: "Daily 3x/day knee flexion protocol tracker with timers.",
};

export default async function KneeFlexionPage() {
    const today = await getTodayUtcKey();
    const initialLog = await getKneeFlexionLog(today);

    return (
        <main className="min-h-screen bg-background">
            <KneeFlexionProtocol
                initialDate={initialLog.date}
                initialCompleted={initialLog.completed}
            />
        </main>
    );
}
import type { Metadata } from "next";
import { KneeFlexionProtocol } from "@/components/knee-flexion-protocol";

export const metadata: Metadata = {
    title: "Deep Knee Flexion Routine",
    description: "Daily 3x/day knee flexion protocol tracker with timers.",
};

export default function KneeFlexionPage() {
    return (
        <main className="min-h-screen bg-background">
            <KneeFlexionProtocol />
        </main>
    );
}
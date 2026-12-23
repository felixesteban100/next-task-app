"use client";

import * as React from "react";
import {
    CheckCircle2,
    Circle,
    Pause,
    Play,
    RotateCcw,
    Flame,
    ShieldAlert,
    CloudDownload,
    Loader2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { saveKneeFlexionLog } from "@/app/actions/knee-flexion";

type SessionId = "morning" | "midday" | "evening";
type SyncStatus = "synced" | "saving" | "offline";

interface ProtocolBlock {
    id: string;
    order: number;
    title: string;
    prescription: string;
    targetSeconds: number;
    cue: string;
    optional?: boolean;
}

interface SessionConfig {
    id: SessionId;
    label: string;
    window: string;
    blocks: ProtocolBlock[];
}

const SESSIONS: SessionConfig[] = [
    {
        id: "morning",
        label: "Morning",
        window: "Session 1",
        blocks: [
            {
                id: "warmup",
                order: 1,
                title: "Warm-up (Bike / Sled)",
                prescription: "3–5 min medium effort",
                targetSeconds: 240,
                cue: "Increase blood flow and heart rate without blowing up your legs.",
            },
            {
                id: "calf",
                order: 2,
                title: "Slant-Board Calf Stretch",
                prescription: "2 sets × 30–45s / side",
                targetSeconds: 45,
                cue: "Toes elevated; add a light quad contraction to open the back of the knee.",
            },
            {
                id: "couch",
                order: 3,
                title: "Couch Stretch (Pelvic Tuck)",
                prescription: "2 sets × 45–60s / side",
                targetSeconds: 60,
                cue: "Posterior pelvic tilt first; progress from bench to wall only when smooth.",
            },
            {
                id: "floss",
                order: 4,
                title: "Voodoo Flossing",
                prescription: "1–2 wraps (1–2 min each)",
                targetSeconds: 90,
                cue: "Gentle flexion/extension; unwrap immediately for numbness, tingling, or sharp pain.",
            },
        ],
    },
    {
        id: "midday",
        label: "Midday / Post-Shift",
        window: "Session 2",
        blocks: [
            {
                id: "warmup",
                order: 1,
                title: "Warm-up (Bike / Sled)",
                prescription: "3–5 min medium effort",
                targetSeconds: 240,
                cue: "Reset stiffness after sitting or standing shifts.",
            },
            {
                id: "calf",
                order: 2,
                title: "Slant-Board Calf Stretch",
                prescription: "2 sets × 30–45s / side",
                targetSeconds: 45,
                cue: "Stay controlled at end range; avoid bouncing.",
            },
            {
                id: "couch",
                order: 3,
                title: "Couch Stretch (Pelvic Tuck)",
                prescription: "2 sets × 45–60s / side",
                targetSeconds: 60,
                cue: "Keep ribs stacked over pelvis so the stretch stays in the quad/front knee.",
            },
            {
                id: "floss",
                order: 4,
                title: "Voodoo Flossing",
                prescription: "1–2 wraps (1–2 min each)",
                targetSeconds: 90,
                cue: "Optional right before cleared end-range flexion work.",
            },
        ],
    },
    {
        id: "evening",
        label: "Evening",
        window: "Session 3",
        blocks: [
            {
                id: "warmup",
                order: 1,
                title: "Easy Warm-up",
                prescription: "2–3 min bike or walk",
                targetSeconds: 150,
                cue: "Light circulation only.",
                optional: true,
            },
            {
                id: "calf",
                order: 2,
                title: "Slant-Board Calf Stretch",
                prescription: "1–2 sets × 30s / side",
                targetSeconds: 30,
                cue: "Light quad engagement to release posterior tension.",
            },
            {
                id: "couch",
                order: 3,
                title: "Couch Stretch (Pelvic Tuck)",
                prescription: "1–2 sets × 45s / side",
                targetSeconds: 45,
                cue: "Smooth nasal breathing; stay well below sharp pain.",
            },
            {
                id: "floss",
                order: 4,
                title: "Voodoo Flossing (Light)",
                prescription: "Optional 1 wrap (light tension)",
                targetSeconds: 60,
                cue: "Keep compression conservative on the third pass to avoid bruising/swelling.",
                optional: true,
            },
        ],
    },
];

const STORAGE_KEY = "knee-flexion-protocol-v1";

function formatSeconds(total: number) {
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface KneeFlexionProtocolProps {
    initialDate: string;
    initialCompleted: Record<string, boolean>;
}

export function KneeFlexionProtocol({
    initialDate,
    initialCompleted,
}: KneeFlexionProtocolProps) {
    const [activeTab, setActiveTab] = React.useState<SessionId>("morning");
    const [completed, setCompleted] =
        React.useState<Record<string, boolean>>(initialCompleted);
    const [syncStatus, setSyncStatus] = React.useState<SyncStatus>("synced");
    const [activeTimerId, setActiveTimerId] = React.useState<string | null>(null);
    const [remainingById, setRemainingById] = React.useState<Record<string, number>>(
        {}
    );
    const [, startTransition] = React.useTransition();

    // Mirror server state into localStorage as a fallback cache
    React.useEffect(() => {
        try {
            window.localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({ date: initialDate, completed })
            );
        } catch {
            // Ignore storage errors
        }
    }, [initialDate, completed]);

    // Countdown tick for the currently running block timer
    React.useEffect(() => {
        if (!activeTimerId) return;

        const interval = window.setInterval(() => {
            setRemainingById((prev) => {
                const current = prev[activeTimerId];
                if (current === undefined || current <= 1) {
                    setActiveTimerId(null);
                    return { ...prev, [activeTimerId]: 0 };
                }
                return { ...prev, [activeTimerId]: current - 1 };
            });
        }, 1000);

        return () => window.clearInterval(interval);
    }, [activeTimerId]);

    const totalBlocks = SESSIONS.reduce((sum, s) => sum + s.blocks.length, 0);
    const completedCount = Object.values(completed).filter(Boolean).length;
    const overallPercent = Math.round((completedCount / totalBlocks) * 100);

    const persistState = (nextCompleted: Record<string, boolean>) => {
        setCompleted(nextCompleted);
        setSyncStatus("saving");
        startTransition(async () => {
            try {
                await saveKneeFlexionLog(initialDate, nextCompleted);
                setSyncStatus("synced");
            } catch {
                setSyncStatus("offline");
            }
        });
    };

    const toggleBlock = (key: string) => {
        persistState({ ...completed, [key]: !completed[key] });
    };

    const resetDay = () => {
        setActiveTimerId(null);
        setRemainingById({});
        persistState({});
    };

    const getTimerValue = (key: string, targetSeconds: number) =>
        remainingById[key] ?? targetSeconds;

    const toggleTimer = (key: string, targetSeconds: number) => {
        if (activeTimerId === key) {
            setActiveTimerId(null);
            return;
        }
        setRemainingById((prev) => ({
            ...prev,
            [key]: prev[key] && prev[key] > 0 ? prev[key] : targetSeconds,
        }));
        setActiveTimerId(key);
    };

    const resetTimer = (key: string, targetSeconds: number) => {
        if (activeTimerId === key) setActiveTimerId(null);
        setRemainingById((prev) => ({ ...prev, [key]: targetSeconds }));
    };

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="gap-1">
                            <Flame className="h-3.5 w-3.5" />
                            3× / Day Protocol
                        </Badge>
                        <span className="text-xs text-muted-foreground">{initialDate}</span>
                        <Badge variant="outline" className="gap-1 text-xs">
                            {syncStatus === "saving" && (
                                <>
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                    Saving
                                </>
                            )}
                            {syncStatus === "synced" && (
                                <>
                                    <CloudDownload className="h-3 w-3 text-emerald-600" />
                                    MongoDB Synced
                                </>
                            )}
                            {syncStatus === "offline" && "Local Cache"}
                        </Badge>
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                        Deep Knee Flexion Routine
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Warm-up → slant-board calf → couch stretch (pelvic tuck) → voodoo
                        flossing.
                    </p>
                </div>

                <Button variant="outline" size="sm" onClick={resetDay} className="gap-1.5">
                    <RotateCcw className="h-4 w-4" />
                    Reset Today
                </Button>
            </div>

            <Card className="py-5">
                <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-base">Daily Completion</CardTitle>
                        <span className="text-sm font-medium tabular-nums">
                            {completedCount} / {totalBlocks} blocks ({overallPercent}%)
                        </span>
                    </div>
                </CardHeader>
                <CardContent>
                    <Progress value={overallPercent} className="h-2.5" />
                </CardContent>
            </Card>

            <Tabs
                value={activeTab}
                onValueChange={(val) => setActiveTab(val as SessionId)}
                className="w-full"
            >
                <TabsList className="grid w-full grid-cols-3">
                    {SESSIONS.map((session) => {
                        const doneInSession = session.blocks.filter(
                            (b) => completed[`${session.id}:${b.id}`]
                        ).length;
                        return (
                            <TabsTrigger
                                key={session.id}
                                value={session.id}
                                className="gap-1.5 text-xs sm:text-sm"
                            >
                                <span>{session.label}</span>
                                <Badge variant="outline" className="hidden sm:inline-flex">
                                    {doneInSession}/{session.blocks.length}
                                </Badge>
                            </TabsTrigger>
                        );
                    })}
                </TabsList>

                {SESSIONS.map((session) => (
                    <TabsContent key={session.id} value={session.id} className="mt-4 space-y-3">
                        {session.blocks.map((block) => {
                            const key = `${session.id}:${block.id}`;
                            const isDone = Boolean(completed[key]);
                            const isRunning = activeTimerId === key;
                            const secondsLeft = getTimerValue(key, block.targetSeconds);

                            return (
                                <Card
                                    key={key}
                                    className={`${isDone ? "border-muted bg-muted/30" : undefined} py-5`}
                                >
                                    <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0 pb-2">
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <CardTitle className="text-base">
                                                    {block.order}. {block.title}
                                                </CardTitle>
                                                <Badge variant="secondary">{block.prescription}</Badge>
                                                {block.optional && (
                                                    <Badge variant="outline">Optional</Badge>
                                                )}
                                            </div>
                                            <CardDescription>{block.cue}</CardDescription>
                                        </div>

                                        <Button
                                            variant={isDone ? "secondary" : "outline"}
                                            size="icon"
                                            aria-label={`Mark ${block.title} complete`}
                                            onClick={() => toggleBlock(key)}
                                        >
                                            {isDone ? (
                                                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                                            ) : (
                                                <Circle className="h-5 w-5" />
                                            )}
                                        </Button>
                                    </CardHeader>

                                    <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                        <span className="font-mono text-sm tabular-nums text-muted-foreground">
                                            Timer: {formatSeconds(secondsLeft)}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                size="sm"
                                                variant={isRunning ? "secondary" : "default"}
                                                onClick={() => toggleTimer(key, block.targetSeconds)}
                                                className="gap-1.5"
                                            >
                                                {isRunning ? (
                                                    <>
                                                        <Pause className="h-3.5 w-3.5" />
                                                        Pause
                                                    </>
                                                ) : (
                                                    <>
                                                        <Play className="h-3.5 w-3.5" />
                                                        Start
                                                    </>
                                                )}
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => resetTimer(key, block.targetSeconds)}
                                            >
                                                Reset
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </TabsContent>
                ))}
            </Tabs>

            <Alert>
                <ShieldAlert className="h-4 w-4" />
                <AlertTitle>Safety &amp; Surgical Guardrails</AlertTitle>
                <AlertDescription>
                    Keep effort controlled without sharp joint pain. Keep evening voodoo
                    flossing light to avoid bruising or swelling, and unwrap immediately if
                    you feel numbness, tingling, or pins-and-needles. Confirm end-range
                    loading with your PT if you are still rehabbing ACL or meniscus repairs.
                </AlertDescription>
            </Alert>
        </div>
    );
}
import { router, useForm } from '@inertiajs/react';
import { AlertCircle, CalendarClock, Mail, Play, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { DASHBOARD_ROUTES, SCHEDULE_FREQUENCY_OPTIONS, WEEKDAY_OPTIONS } from '@/lib/dashboards';
import type { DashboardRecord, ScheduleFrequency } from '@/types/dashboards';

interface DashboardSchedulesDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    dashboard: DashboardRecord;
}

interface ScheduleFormValues {
    name: string;
    recipient_email: string;
    frequency: ScheduleFrequency;
    run_at_hour: string;
    day_of_week: string;
}

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) => ({
    value: hour,
    label: `${String(hour).padStart(2, '0')}:00 UTC`,
}));

export function DashboardSchedulesDialog({ open, onOpenChange, dashboard }: DashboardSchedulesDialogProps) {
    const schedules = dashboard.schedules ?? [];
    const [busyScheduleId, setBusyScheduleId] = useState<number | null>(null);

    const form = useForm<ScheduleFormValues>({
        name: '',
        recipient_email: '',
        frequency: 'daily',
        run_at_hour: '8',
        day_of_week: '1',
    });

    function handleCreate(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        form.transform((data) => ({
            name: data.name,
            recipient_email: data.recipient_email,
            frequency: data.frequency,
            run_at_hour: Number(data.run_at_hour) || 0,
            day_of_week: Number(data.day_of_week) || 0,
        }));

        form.post(DASHBOARD_ROUTES.SCHEDULES_STORE(dashboard.id), {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
            },
        });
    }

    function handleRunNow(scheduleId: number) {
        setBusyScheduleId(scheduleId);
        router.post(
            DASHBOARD_ROUTES.SCHEDULES_RUN(dashboard.id, scheduleId),
            {},
            {
                preserveScroll: true,
                onFinish: () => setBusyScheduleId(null),
            },
        );
    }

    function handleDelete(scheduleId: number) {
        setBusyScheduleId(scheduleId);
        router.delete(DASHBOARD_ROUTES.SCHEDULES_DESTROY(dashboard.id, scheduleId), {
            preserveScroll: true,
            onFinish: () => setBusyScheduleId(null),
        });
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Scheduled CSV &amp; Email Reports</DialogTitle>
                    <DialogDescription>
                        Queue automated dashboard snapshots delivered as CSV email attachments on your chosen cadence.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6">
                    <div className="space-y-2.5">
                        <h3 className="flex items-center gap-2 text-sm font-medium">
                            <CalendarClock className="size-4 text-muted-foreground" />
                            Configured Schedules ({schedules.length})
                        </h3>

                        {schedules.length === 0 ? (
                            <p className="rounded-md border border-dashed py-6 text-center text-xs text-muted-foreground">
                                No automated reports scheduled yet.
                            </p>
                        ) : (
                            <div className="space-y-2.5">
                                {schedules.map((sched) => (
                                    <div key={sched.id} className="space-y-2 rounded-md border p-3">
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div className="space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm font-medium">{sched.name}</span>
                                                    <Badge variant="outline" className="text-[11px] uppercase">
                                                        {sched.frequency}
                                                    </Badge>
                                                    {sched.frequency !== 'hourly' && (
                                                        <span className="text-xs text-muted-foreground">
                                                            at {String(sched.run_at_hour).padStart(2, '0')}:00 UTC
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                    <Mail className="size-3" />
                                                    <span>{sched.recipient_email}</span>
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={busyScheduleId === sched.id}
                                                    onClick={() => handleRunNow(sched.id)}
                                                >
                                                    <Play />
                                                    Run Now
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    title="Delete schedule"
                                                    disabled={busyScheduleId === sched.id}
                                                    onClick={() => handleDelete(sched.id)}
                                                >
                                                    <Trash2 className="text-destructive" />
                                                    <span className="sr-only">Delete schedule</span>
                                                </Button>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                                            <span>
                                                Last run:{' '}
                                                {sched.last_run_at
                                                    ? new Date(sched.last_run_at).toLocaleString()
                                                    : 'Never'}
                                            </span>
                                            {sched.next_run_at && (
                                                <span>Next: {new Date(sched.next_run_at).toLocaleString()}</span>
                                            )}
                                        </div>

                                        {sched.last_error && (
                                            <Alert variant="destructive" className="py-2">
                                                <AlertCircle className="size-3.5" />
                                                <AlertDescription className="font-mono text-[11px]">
                                                    {sched.last_error}
                                                </AlertDescription>
                                            </Alert>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <Separator />

                    <form onSubmit={handleCreate} className="space-y-4">
                        <h3 className="text-sm font-medium">Add Scheduled Report</h3>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="sched-name">Schedule Name</Label>
                                <Input
                                    id="sched-name"
                                    value={form.data.name}
                                    onChange={(event) => form.setData('name', event.target.value)}
                                    placeholder="Daily Executive Digest"
                                    required
                                />
                                {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="sched-email">Recipient Email</Label>
                                <Input
                                    id="sched-email"
                                    type="email"
                                    value={form.data.recipient_email}
                                    onChange={(event) => form.setData('recipient_email', event.target.value)}
                                    placeholder="analytics@company.com"
                                    required
                                />
                                {form.errors.recipient_email && (
                                    <p className="text-xs text-destructive">{form.errors.recipient_email}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="space-y-2">
                                <Label htmlFor="sched-freq">Frequency</Label>
                                <Select
                                    value={form.data.frequency}
                                    onValueChange={(val) => form.setData('frequency', val as ScheduleFrequency)}
                                >
                                    <SelectTrigger id="sched-freq">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {SCHEDULE_FREQUENCY_OPTIONS.map((option) => (
                                            <SelectItem key={option.value} value={option.value}>
                                                {option.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {form.data.frequency !== 'hourly' && (
                                <div className="space-y-2">
                                    <Label htmlFor="sched-hour">Run Hour</Label>
                                    <Select
                                        value={form.data.run_at_hour}
                                        onValueChange={(val) => form.setData('run_at_hour', val)}
                                    >
                                        <SelectTrigger id="sched-hour">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {HOUR_OPTIONS.map((option) => (
                                                <SelectItem key={option.value} value={String(option.value)}>
                                                    {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            {form.data.frequency === 'weekly' && (
                                <div className="space-y-2">
                                    <Label htmlFor="sched-weekday">Day of Week</Label>
                                    <Select
                                        value={form.data.day_of_week}
                                        onValueChange={(val) => form.setData('day_of_week', val)}
                                    >
                                        <SelectTrigger id="sched-weekday">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {WEEKDAY_OPTIONS.map((option) => (
                                                <SelectItem key={option.value} value={String(option.value)}>
                                                    {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                                Close
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                <Plus />
                                {form.processing ? 'Scheduling...' : 'Create Schedule'}
                            </Button>
                        </DialogFooter>
                    </form>
                </div>
            </DialogContent>
        </Dialog>
    );
}


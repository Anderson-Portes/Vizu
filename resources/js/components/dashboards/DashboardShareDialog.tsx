import { router, useForm } from '@inertiajs/react';
import { Check, Copy, ExternalLink, Globe, Link2Off, Save, Zap } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';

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
import { AUTO_REFRESH_OPTIONS, CACHE_TTL_OPTIONS, DASHBOARD_ROUTES } from '@/lib/dashboards';
import type { DashboardRecord } from '@/types/dashboards';

interface DashboardShareDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    dashboard: DashboardRecord;
}

interface SettingsFormValues {
    cache_ttl_seconds: string;
    auto_refresh_seconds: string;
}

export function DashboardShareDialog({ open, onOpenChange, dashboard }: DashboardShareDialogProps) {
    const [copied, setCopied] = useState(false);
    const [isUpdatingShare, setIsUpdatingShare] = useState(false);

    const form = useForm<SettingsFormValues>({
        cache_ttl_seconds: String(dashboard.cache_ttl_seconds ?? 0),
        auto_refresh_seconds: String(dashboard.auto_refresh_seconds ?? 0),
    });

    useEffect(() => {
        if (!open) {
            return;
        }

        form.setData({
            cache_ttl_seconds: String(dashboard.cache_ttl_seconds ?? 0),
            auto_refresh_seconds: String(dashboard.auto_refresh_seconds ?? 0),
        });
        form.clearErrors();
        // Reset settings form when opening dialog.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, dashboard.cache_ttl_seconds, dashboard.auto_refresh_seconds]);

    const shareUrl =
        dashboard.share_token && typeof window !== 'undefined'
            ? `${window.location.origin}${DASHBOARD_ROUTES.PUBLIC_SHOW(dashboard.share_token)}`
            : dashboard.share_token
              ? DASHBOARD_ROUTES.PUBLIC_SHOW(dashboard.share_token)
              : '';

    function handleCopyUrl() {
        if (!shareUrl || typeof navigator === 'undefined') {
            return;
        }

        void navigator.clipboard.writeText(shareUrl).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        });
    }

    function handleGenerateShare() {
        setIsUpdatingShare(true);
        router.post(
            DASHBOARD_ROUTES.SHARE(dashboard.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setIsUpdatingShare(false),
            },
        );
    }

    function handleRevokeShare() {
        setIsUpdatingShare(true);
        router.delete(DASHBOARD_ROUTES.SHARE(dashboard.id), {
            preserveScroll: true,
            onFinish: () => setIsUpdatingShare(false),
        });
    }

    function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        form.transform((data) => ({
            cache_ttl_seconds: Number(data.cache_ttl_seconds) || 0,
            auto_refresh_seconds: Number(data.auto_refresh_seconds) || 0,
        }));

        form.put(DASHBOARD_ROUTES.SETTINGS(dashboard.id), {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Share, Cache &amp; Auto-Refresh</DialogTitle>
                    <DialogDescription>
                        Manage public read-only sharing and configure cache TTL and live TV refresh cadence.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6">
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm font-medium">
                            <Globe className="size-4 text-muted-foreground" />
                            <span>Public Read-Only Link</span>
                        </div>

                        {dashboard.share_token ? (
                            <div className="space-y-2.5">
                                <div className="flex items-center gap-2">
                                    <Input value={shareUrl} readOnly className="font-mono text-xs" />
                                    <Button type="button" variant="outline" size="sm" onClick={handleCopyUrl}>
                                        {copied ? <Check className="text-emerald-600" /> : <Copy />}
                                        {copied ? 'Copied' : 'Copy'}
                                    </Button>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <Button variant="link" size="sm" className="h-auto px-0 text-xs" asChild>
                                        <a href={shareUrl} target="_blank" rel="noreferrer">
                                            Open public view
                                            <ExternalLink className="ml-1 size-3" />
                                        </a>
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        size="sm"
                                        disabled={isUpdatingShare}
                                        onClick={handleRevokeShare}
                                    >
                                        <Link2Off />
                                        Revoke Link
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/25 p-3">
                                <p className="text-xs text-muted-foreground">
                                    Sharing is currently disabled. Anyone with a generated link can view live widgets
                                    without logging in.
                                </p>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={isUpdatingShare}
                                    onClick={handleGenerateShare}
                                >
                                    Enable Sharing
                                </Button>
                            </div>
                        )}
                    </div>

                    <Separator />

                    <form onSubmit={handleSaveSettings} className="space-y-4">
                        <div className="flex items-center gap-2 text-sm font-medium">
                            <Zap className="size-4 text-muted-foreground" />
                            <span>Performance &amp; Presentation Defaults</span>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="settings-cache-ttl">Query Cache TTL</Label>
                                <Select
                                    value={form.data.cache_ttl_seconds}
                                    onValueChange={(value) => form.setData('cache_ttl_seconds', value)}
                                >
                                    <SelectTrigger id="settings-cache-ttl">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {CACHE_TTL_OPTIONS.map((option) => (
                                            <SelectItem key={option.value} value={String(option.value)}>
                                                {option.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {form.errors.cache_ttl_seconds && (
                                    <p className="text-xs text-destructive">{form.errors.cache_ttl_seconds}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="settings-auto-refresh">Default Auto-Refresh</Label>
                                <Select
                                    value={form.data.auto_refresh_seconds}
                                    onValueChange={(value) => form.setData('auto_refresh_seconds', value)}
                                >
                                    <SelectTrigger id="settings-auto-refresh">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {AUTO_REFRESH_OPTIONS.map((option) => (
                                            <SelectItem key={option.value} value={String(option.value)}>
                                                {option.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {form.errors.auto_refresh_seconds && (
                                    <p className="text-xs text-destructive">{form.errors.auto_refresh_seconds}</p>
                                )}
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                                Close
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                <Save />
                                {form.processing ? 'Saving...' : 'Save Settings'}
                            </Button>
                        </DialogFooter>
                    </form>
                </div>
            </DialogContent>
        </Dialog>
    );
}


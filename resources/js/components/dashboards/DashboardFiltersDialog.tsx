import { useForm } from '@inertiajs/react';
import { Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect } from 'react';

import { ParameterValueInput } from '@/components/filters/ParameterValueInput';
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
import { DASHBOARD_ROUTES } from '@/lib/dashboards';
import { PARAMETER_TYPE_OPTIONS, formatDefaultParamLabel } from '@/lib/queries';
import type { DashboardCardRecord, DashboardFilter } from '@/types/dashboards';
import type { ParameterType } from '@/types/queries';

interface DashboardFiltersDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    dashboardId: number;
    existingFilters: DashboardFilter[];
    cards: DashboardCardRecord[];
}

interface FiltersFormState {
    filters: DashboardFilter[];
}

function collectSuggestedParameters(
    cards: DashboardCardRecord[],
    currentFilters: DashboardFilter[],
): DashboardFilter[] {
    const existingKeys = new Set(currentFilters.map((item) => item.key));
    const seen = new Set<string>();
    const suggestions: DashboardFilter[] = [];

    for (const card of cards) {
        for (const param of card.query?.parameters ?? []) {
            if (existingKeys.has(param.name) || seen.has(param.name)) {
                continue;
            }
            seen.add(param.name);
            suggestions.push({
                key: param.name,
                label: param.label || formatDefaultParamLabel(param.name),
                type: param.type,
                defaultValue: param.defaultValue ?? '',
            });
        }
    }

    return suggestions;
}

export function DashboardFiltersDialog({
    open,
    onOpenChange,
    dashboardId,
    existingFilters,
    cards,
}: DashboardFiltersDialogProps) {
    const form = useForm<FiltersFormState>({
        filters: existingFilters,
    });

    useEffect(() => {
        if (!open) {
            return;
        }

        form.setData(
            'filters',
            existingFilters.map((item) => ({
                key: item.key,
                label: item.label,
                type: item.type,
                defaultValue: item.defaultValue ?? '',
            })),
        );
        form.clearErrors();
        // Reset filter list whenever the modal opens.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const suggestions = collectSuggestedParameters(cards, form.data.filters);

    function handleAddFilter(preset?: DashboardFilter) {
        form.setData('filters', [
            ...form.data.filters,
            preset ?? {
                key: '',
                label: '',
                type: 'text',
                defaultValue: '',
            },
        ]);
    }

    function handleUpdateFilter(index: number, patch: Partial<DashboardFilter>) {
        form.setData(
            'filters',
            form.data.filters.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
        );
    }

    function handleRemoveFilter(index: number) {
        form.setData(
            'filters',
            form.data.filters.filter((_, idx) => idx !== index),
        );
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        form.put(DASHBOARD_ROUTES.FILTERS_UPDATE(dashboardId), {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
            },
        });
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="inline-flex items-center gap-2">
                        <SlidersHorizontal className="size-4" />
                        Dashboard Filters
                    </DialogTitle>
                    <DialogDescription>
                        Configure interactive filter controls synced to query parameters across dashboard widgets.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {suggestions.length > 0 && (
                        <div className="rounded-md border bg-muted/30 p-3">
                            <p className="mb-2 text-xs font-medium text-muted-foreground">
                                Quick-add from widget parameters:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {suggestions.map((item) => (
                                    <Button
                                        key={item.key}
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-7 text-xs"
                                        onClick={() => handleAddFilter(item)}
                                    >
                                        <Plus className="size-3" />
                                        {item.label} ({item.key})
                                    </Button>
                                ))}
                            </div>
                        </div>
                    )}

                    {form.data.filters.length === 0 ? (
                        <div className="rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
                            No dashboard filters yet. Add a filter key matching a query{' '}
                            <code className="font-mono text-xs">{'{{parameter}}'}</code>.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {form.data.filters.map((filter, idx) => (
                                <div key={idx} className="space-y-3 rounded-md border p-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <Badge variant="outline" className="font-mono text-[11px]">
                                            Filter #{idx + 1}
                                        </Badge>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            onClick={() => handleRemoveFilter(idx)}
                                        >
                                            <Trash2 className="text-destructive" />
                                            <span className="sr-only">Remove filter</span>
                                        </Button>
                                    </div>

                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label htmlFor={`filter-key-${idx}`}>Filter Key</Label>
                                            <Input
                                                id={`filter-key-${idx}`}
                                                value={filter.key}
                                                onChange={(event) => {
                                                    const nextKey = event.target.value;
                                                    const patch: Partial<DashboardFilter> = { key: nextKey };
                                                    if (!filter.label.trim() && nextKey.trim()) {
                                                        patch.label = formatDefaultParamLabel(nextKey.trim());
                                                    }
                                                    handleUpdateFilter(idx, patch);
                                                }}
                                                placeholder="status"
                                                className="font-mono text-xs"
                                                required
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor={`filter-label-${idx}`}>Display Label</Label>
                                            <Input
                                                id={`filter-label-${idx}`}
                                                value={filter.label}
                                                onChange={(event) =>
                                                    handleUpdateFilter(idx, { label: event.target.value })
                                                }
                                                placeholder="Order Status"
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label htmlFor={`filter-type-${idx}`}>Value Type</Label>
                                            <Select
                                                value={filter.type}
                                                onValueChange={(value) =>
                                                    handleUpdateFilter(idx, {
                                                        type: value as ParameterType,
                                                        defaultValue: '',
                                                    })
                                                }
                                            >
                                                <SelectTrigger id={`filter-type-${idx}`}>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {PARAMETER_TYPE_OPTIONS.map((option) => (
                                                        <SelectItem key={option.value} value={option.value}>
                                                            {option.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor={`filter-default-${idx}`}>Default Value (optional)</Label>
                                            <ParameterValueInput
                                                id={`filter-default-${idx}`}
                                                type={filter.type}
                                                value={filter.defaultValue ?? ''}
                                                placeholder="Optional default"
                                                onChange={(val) => handleUpdateFilter(idx, { defaultValue: val })}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {form.errors.filters && <p className="text-xs text-destructive">{form.errors.filters}</p>}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                        <Button type="button" variant="outline" size="sm" onClick={() => handleAddFilter()}>
                            <Plus />
                            Add Filter
                        </Button>

                        <DialogFooter className="gap-2">
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? 'Saving...' : 'Save Filters'}
                            </Button>
                        </DialogFooter>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

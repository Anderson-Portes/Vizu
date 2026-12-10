import { Play, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { FormEvent } from 'react';

import { ParameterValueInput } from '@/components/filters/ParameterValueInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import type { DashboardFilter } from '@/types/dashboards';

interface DashboardFilterBarProps {
    filters: DashboardFilter[];
    values: Record<string, string>;
    isExecuting: boolean;
    onChangeValue: (key: string, value: string) => void;
    onApply: () => void;
    onReset: () => void;
}

export function DashboardFilterBar({
    filters,
    values,
    isExecuting,
    onChangeValue,
    onApply,
    onReset,
}: DashboardFilterBarProps) {
    if (filters.length === 0) {
        return null;
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onApply();
    }

    return (
        <Card className="print:hidden">
            <CardContent className="pt-4">
                <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-4">
                    <div className="flex items-center gap-1.5 pb-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                        <SlidersHorizontal className="size-3.5" />
                        <span>Filters</span>
                    </div>

                    {filters.map((filter) => (
                        <div key={filter.key} className="min-w-40 flex-1 space-y-1.5 sm:max-w-56">
                            <Label htmlFor={`dash-filter-${filter.key}`} className="text-xs">
                                {filter.label}
                            </Label>
                            <ParameterValueInput
                                id={`dash-filter-${filter.key}`}
                                type={filter.type}
                                value={values[filter.key] ?? ''}
                                placeholder={filter.defaultValue || `Filter by ${filter.label.toLowerCase()}...`}
                                className="h-9"
                                onChange={(val) => onChangeValue(filter.key, val)}
                            />
                        </div>
                    ))}

                    <div className="flex items-center gap-2">
                        <Button type="submit" size="sm" disabled={isExecuting}>
                            <Play />
                            Apply
                        </Button>
                        <Button type="button" variant="outline" size="sm" disabled={isExecuting} onClick={onReset}>
                            <RotateCcw />
                            Reset
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}

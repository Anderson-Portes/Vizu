import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ParameterType } from '@/types/queries';

const BOOLEAN_ANY_VALUE = '__unset__';

interface ParameterValueInputProps {
    id?: string;
    type: ParameterType;
    value: string;
    placeholder?: string;
    className?: string;
    onChange: (value: string) => void;
}

export function ParameterValueInput({ id, type, value, placeholder, className, onChange }: ParameterValueInputProps) {
    if (type === 'boolean') {
        return (
            <Select
                value={value || BOOLEAN_ANY_VALUE}
                onValueChange={(nextValue) => onChange(nextValue === BOOLEAN_ANY_VALUE ? '' : nextValue)}
            >
                <SelectTrigger id={id} className={className}>
                    <SelectValue placeholder={placeholder || 'Any'} />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={BOOLEAN_ANY_VALUE}>Any (unset)</SelectItem>
                    <SelectItem value="true">True</SelectItem>
                    <SelectItem value="false">False</SelectItem>
                </SelectContent>
            </Select>
        );
    }

    const inputTypeMap: Record<Exclude<ParameterType, 'boolean'>, string> = {
        text: 'text',
        number: 'number',
        date: 'date',
    };

    return (
        <Input
            id={id}
            type={inputTypeMap[type] ?? 'text'}
            step={type === 'number' ? 'any' : undefined}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            className={className}
        />
    );
}

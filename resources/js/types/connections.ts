export type ConnectionDriver = 'postgres' | 'mysql' | 'mariadb' | 'sqlite' | 'csv' | 'excel' | 'json';

export interface ConnectionRecord {
    id: number;
    user_id: number;
    name: string;
    driver: ConnectionDriver;
    host: string | null;
    port: number | null;
    database_name: string;
    source_filename: string | null;
    username: string | null;
    ssl_mode: string | null;
    last_tested_at: string | null;
    last_test_status: string | null;
    last_test_error: string | null;
    created_at: string;
    updated_at: string;
}

export interface ConnectionProbeResult {
    ok: boolean;
    latencyMs: number;
    error?: string;
}

export interface TableSummary {
    name: string;
    schema: string;
}

export interface ViewSummary {
    name: string;
    schema: string;
}

export interface ColumnDetails {
    name: string;
    type: string;
    nullable: boolean;
    default: string | null;
    autoIncrement: boolean;
    comment: string;
}

export interface IndexDetails {
    name: string;
    columns: string[];
    unique: boolean;
    primary: boolean;
}

export interface ForeignKeyDetails {
    name: string;
    columns: string[];
    foreignSchema: string;
    foreignTable: string;
    foreignColumns: string[];
    onUpdate: string;
    onDelete: string;
}

export interface TableDetails {
    name: string;
    schema: string;
    columns: ColumnDetails[];
    indexes: IndexDetails[];
    foreignKeys: ForeignKeyDetails[];
}

export interface SchemaOverview {
    tables: TableSummary[];
    views: ViewSummary[];
    selectedTable?: TableDetails;
    error?: string;
}

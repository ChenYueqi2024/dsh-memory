// Minimal ambient declarations for optional dsh host peer packages so
// `tsc --noEmit` can typecheck src/ in standalone repositories without
// installing the host runtime.

declare module '@deepseek-ai/cordis' {
  export interface Logger {
    bind?(name: string): Logger
    info(message: string): void
    warn(message: string): void
    error(message: string): void
  }

  export interface Context {
    logger: Logger
    llm: {
      stream(options: unknown): AsyncIterable<unknown>
    }
    tools: {
      register(tool: unknown): void
    }
    agents: {
      list(): any[]
    }
    storageDomain: {
      open<D>(domain: D): Promise<import('@deepseek-ai/dsh-storage-domain').Domain<D>>
    }
    on(event: string, listener: (...args: any[]) => unknown): unknown
    effect(callback: () => void | (() => void | Promise<void>), label?: string): void
  }
}

declare module '@deepseek-ai/dsh-agent' {
  export {}
}

declare module '@deepseek-ai/schemastery' {
  interface Schema<T = any> {
    default(value: T): Schema<T>
    step(n: number): Schema<T>
    min(n: number): Schema<T>
  }
  interface SchemaStatic {
    object<T>(shape: { [K in keyof T]: Schema<T[K]> }): Schema<T>
    string(): Schema<string>
    number(): Schema<number>
    boolean(): Schema<boolean>
  }
  type SchemaType<T = any> = Schema<T>
  const Schema: SchemaStatic
  export default Schema
  export type { SchemaType as z }
}

declare module '@deepseek-ai/dsh-storage-domain' {
  export interface KvTable<K, V> {
    get(key: K): V | undefined
    entries(): IterableIterator<[K, V]>
    put(key: K, value: V): Promise<void>
    delete(key: K): Promise<boolean>
  }

  export interface Domain<_D = unknown> {
    table<V = any>(name: string): KvTable<string, V>
    close(): Promise<void>
  }

  export function defineDomain<T>(definition: T): T
}

declare module '@deepseek-ai/dsh-tools' {
  export interface ToolExecContext {
    agent?: {
      session?: {
        id?: string
        header?: {
          cwd?: string
          origin?: string
        }
      }
    }
  }

  export interface ToolDefinition<TArgs extends Record<string, any> = Record<string, any>, TOut = any> {
    name: string
    description: string
    parameters: Record<string, unknown>
    output: {
      schema: Record<string, unknown>
      render: (args: TArgs, value: TOut) => { type: 'text'; text: string }[]
    }
    execute: (args: TArgs, exec: ToolExecContext) => Promise<TOut>
    presentCall?: (args: TArgs) => Record<string, unknown>
  }

  export function defineTool<TArgs extends Record<string, any> = Record<string, any>, TOut = any>(
    def: ToolDefinition<TArgs, TOut>,
  ): ToolDefinition<TArgs, TOut>
}

declare module '@deepseek-ai/dsh-llm' {
  export interface GenerateOptions {
    provider: string
    model: string
    messages: unknown[]
    system?: string
    maxTokens?: number
    sessionId?: string
    purpose?: string
    signal?: AbortSignal
  }

  export function createUserMessage(message: {
    content: { type: 'text'; text: string }[]
    source?: unknown
  }): unknown

  export class BlockAssembler {
    finish?: { kind: string }
    push(chunk: unknown): void
    blocks(): { type: string; text: string }[] | undefined
  }
}

declare module 'zod' {
  interface ZodType {
    max(n: number): ZodType
    optional(): ZodType
  }
  export const z: {
    object(shape: Record<string, ZodType>): ZodType
    string(): ZodType
    number(): ZodType
    boolean(): ZodType
    enum(values: readonly [string, ...string[]]): ZodType
    array(item: ZodType): ZodType
  }
}

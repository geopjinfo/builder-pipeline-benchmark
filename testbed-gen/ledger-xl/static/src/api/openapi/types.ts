/** The subset of OpenAPI 3.1 this service emits. Each module contributes its paths and schemas (CONVENTIONS.md §7). */
export interface JsonSchema {
  type?: 'object' | 'array' | 'string' | 'integer' | 'number' | 'boolean' | 'null' | Array<'object' | 'array' | 'string' | 'integer' | 'number' | 'boolean' | 'null'>;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean;
  items?: JsonSchema;
  enum?: string[];
  format?: string;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  minProperties?: number;
  description?: string;
  default?: unknown;
  $ref?: string;
}

export interface OpenApiParameter {
  name: string;
  in: 'path' | 'query' | 'header';
  required?: boolean;
  description?: string;
  schema: JsonSchema;
}

export interface OpenApiResponse {
  description: string;
  content?: Record<string, { schema: JsonSchema }>;
}

export interface OpenApiOperation {
  operationId: string;
  summary: string;
  tags: string[];
  parameters?: OpenApiParameter[];
  requestBody?: { required: boolean; content: Record<string, { schema: JsonSchema }> };
  responses: Record<string, OpenApiResponse>;
  /** The permission the route checks; absent when the route has no permission entry. */
  'x-permission'?: string;
}

export type HttpMethod = 'get' | 'post' | 'patch' | 'put' | 'delete';

export type OpenApiPathItem = Partial<Record<HttpMethod, OpenApiOperation>>;

export type OpenApiPaths = Record<string, OpenApiPathItem>;

export type OpenApiSchemas = Record<string, JsonSchema>;

export interface OpenApiDocument {
  openapi: '3.1.0';
  info: { title: string; version: string; description: string };
  servers: Array<{ url: string }>;
  tags: Array<{ name: string; description: string }>;
  paths: OpenApiPaths;
  components: { schemas: OpenApiSchemas; securitySchemes: Record<string, { type: 'apiKey'; in: 'header'; name: string }> };
  security: Array<Record<string, string[]>>;
}

export interface ModuleDocs {
  tag: { name: string; description: string };
  paths: OpenApiPaths;
  schemas: OpenApiSchemas;
}

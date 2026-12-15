// Generated automatically from openapi.json — jangan edit berkas ini secara manual.
// Sumber: NusaMarket Orders Contract v1.0.0

export interface paths {
  "/orders": {
      get: {
        responses: {
        200: { content: {
          "application/json": components['schemas']["OrderListResponse"];
        } };
        };
      };
      post: {
        responses: {
        201: { content: {
          "application/json": components['schemas']["OrderDto"];
        } };
        409: { content: {
          "application/problem+json": components['schemas']["ProblemDetails"];
        } };
        422: { content: {
          "application/problem+json": components['schemas']["ProblemDetails"];
        } };
        };
      };
  };
}

export interface components {
  schemas: {
    CreateOrderRequest: {
      customer_name: string;
      total_idr: number;
    };
    OrderDto: {
      order_id: string;
      customer_name: string;
      total_idr: number;
      created_at_utc: string;
      status: "pending" | "paid" | "cancelled";
    };
    OrderListResponse: {
      items: Array<components['schemas']["OrderDto"]>;
      next_cursor: string | null;
    };
    FieldViolation: {
      field: string;
      message: string;
    };
    ProblemDetails: {
      type: string;
      title: string;
      status: number;
      detail?: string;
      instance?: string;
      errors?: Array<components['schemas']["FieldViolation"]>;
    };
  };
}

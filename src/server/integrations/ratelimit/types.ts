export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
};

export interface RateLimiter {
  limit(key: string, maxRequests: number, windowSeconds: number): Promise<RateLimitResult>;
}

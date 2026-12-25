import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CloudflareDatabaseUrlMissingError,
  pgPoolConfig,
  resolvePrismaRuntimeMode,
} from "./prisma-runtime";

/**
 * Batch 0 (delta audit 2026-12-15, A1/P0): thiếu DATABASE_URL trên
 * Cloudflare từng lặng lẽ rơi về engine nhị phân và mọi trang DB thành
 * khung tải 200. Ba trạng thái chọn runtime + cấu hình pool pg phải
 * khoá bằng test.
 */

test("cloudflare + có DATABASE_URL thì đi adapter-pg", () => {
  assert.equal(
    resolvePrismaRuntimeMode({
      SCIENCEPEDIA_RUNTIME: "cloudflare",
      DATABASE_URL: "postgresql://u:p@host:6543/db",
    }),
    "adapter-pg",
  );
});

test("cloudflare + thiếu DATABASE_URL thì ném lỗi rõ tên, không dự phòng", () => {
  assert.throws(
    () => resolvePrismaRuntimeMode({ SCIENCEPEDIA_RUNTIME: "cloudflare" }),
    (error: unknown) =>
      error instanceof CloudflareDatabaseUrlMissingError &&
      /DATABASE_URL/.test((error as Error).message),
  );
  assert.throws(
    () =>
      resolvePrismaRuntimeMode({
        SCIENCEPEDIA_RUNTIME: "cloudflare",
        DATABASE_URL: "",
      }),
    CloudflareDatabaseUrlMissingError,
  );
});

test("runtime khác giữ engine nhị phân kể cả khi thiếu URL (build local/CI)", () => {
  assert.equal(resolvePrismaRuntimeMode({}), "binary-engine");
  assert.equal(
    resolvePrismaRuntimeMode({ SCIENCEPEDIA_RUNTIME: "vercel" }),
    "binary-engine",
  );
});

test("next build có URL thì đi adapter-pg và chờ kết nối lâu hơn", () => {
  const url = "postgresql://u:p@host:6543/db?pgbouncer=true";
  const NEXT_PHASE = "phase-production-build";
  assert.equal(resolvePrismaRuntimeMode({ NEXT_PHASE, DATABASE_URL: url }), "adapter-pg");
  // CI build không có CSDL: vẫn phải import được module.
  assert.equal(resolvePrismaRuntimeMode({ NEXT_PHASE }), "binary-engine");
  assert.equal(pgPoolConfig(url, { duringBuild: true }).connectionTimeoutMillis, 30_000);
  assert.equal(pgPoolConfig(url).connectionTimeoutMillis, 10_000);
});

test("pool gỡ tham số Prisma/pgbouncer, giữ max 5 và timeout kết nối", () => {
  const config = pgPoolConfig(
    "postgresql://u:p@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5&pool_timeout=30",
  );
  assert.equal(config.max, 5);
  assert.equal(config.connectionTimeoutMillis, 10_000);
  assert.ok(!config.connectionString.includes("pgbouncer"));
  assert.ok(!config.connectionString.includes("connection_limit"));
  assert.ok(!config.connectionString.includes("pool_timeout"));
});

test("pooler Supabase không có sslmode vẫn bật TLS (pooler bắt buộc)", () => {
  const config = pgPoolConfig(
    "postgresql://u:p@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres",
  );
  assert.deepEqual(config.ssl, { rejectUnauthorized: false });
});

test("sslmode=require bật TLS và không còn nằm trong chuỗi kết nối", () => {
  const config = pgPoolConfig(
    "postgresql://u:p@db.example.com:5432/postgres?sslmode=require",
  );
  assert.deepEqual(config.ssl, { rejectUnauthorized: false });
  assert.ok(!config.connectionString.includes("sslmode"));
});

test("sslmode=disable được tôn trọng kể cả trên pooler Supabase", () => {
  const config = pgPoolConfig(
    "postgresql://u:p@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=disable",
  );
  assert.equal(config.ssl, undefined);
});

test("host thường không sslmode giữ mặc định pg, không tự bật TLS", () => {
  const config = pgPoolConfig("postgresql://u:p@localhost:5432/sciencepedia");
  assert.equal(config.ssl, undefined);
});

import { describeDatabaseTarget } from "./prisma-runtime";

test("describeDatabaseTarget: pooler đúng dạng, không lộ giá trị", () => {
  const d = describeDatabaseTarget(
    "postgresql://postgres.abcdefghij:s3cret@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true",
  );
  assert.deepEqual(d, {
    configured: true,
    hostClass: "supabase-pooler",
    port: 6543,
    userFormat: "postgres.<ref>",
    sslmode: null,
    password: "present",
  });
  assert.ok(!JSON.stringify(d).includes("s3cret"));
  assert.ok(!JSON.stringify(d).includes("abcdefghij"));
});

test("describeDatabaseTarget: host direct + username trần + placeholder bị lộ diện", () => {
  const d = describeDatabaseTarget(
    "postgresql://postgres:[YOUR-PASSWORD]@db.abcdefghij.supabase.co:6543/postgres",
  );
  assert.equal(d.hostClass, "supabase-direct");
  assert.equal(d.userFormat, "postgres");
  assert.equal(d.password, "placeholder");
});

test("qua Hyperdrive thì tắt TLS chặng Worker→Hyperdrive (sslmode=disable)", () => {
  const config = pgPoolConfig(
    "postgresql://u:p@hyperdrive.example.com:5432/postgres?sslmode=require",
    { viaHyperdrive: true },
  );
  assert.equal(config.ssl, false);
  assert.ok(config.connectionString.includes("sslmode=disable"));
  // Pool Hyperdrive ~20 slot origin, mỗi request một Pool: max phải
  // nhỏ và idle ngắn, không thì cạn slot -> 58000 (2026-12-16).
  assert.equal(config.max, 2);
  assert.equal(config.idleTimeoutMillis, 5_000);
  assert.equal(config.allowExitOnIdle, true);
});

test("describeDatabaseTarget: thiếu URL / URL hỏng", () => {
  assert.equal(describeDatabaseTarget(undefined).configured, false);
  assert.equal(describeDatabaseTarget("not a url").hostClass, "unparseable");
});

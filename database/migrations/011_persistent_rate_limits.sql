BEGIN;

CREATE TABLE IF NOT EXISTS app.request_rate_limits (
  bucket_hash text PRIMARY KEY CHECK (bucket_hash ~ '^[0-9a-f]{64}$'),
  request_count integer NOT NULL CHECK (request_count > 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS request_rate_limits_expiry_idx
  ON app.request_rate_limits (expires_at);

REVOKE ALL ON app.request_rate_limits FROM PUBLIC;
REVOKE ALL ON app.request_rate_limits FROM kitchenmum_app;

CREATE OR REPLACE FUNCTION app.consume_request_rate_limit(
  p_bucket_hash text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_allowed boolean;
  v_limit integer := GREATEST(1, LEAST(p_limit, 1000));
  v_window integer := GREATEST(1, LEAST(p_window_seconds, 86400));
BEGIN
  IF p_bucket_hash IS NULL OR p_bucket_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid rate-limit bucket';
  END IF;

  INSERT INTO app.request_rate_limits(
    bucket_hash, request_count, window_started_at, expires_at
  ) VALUES (
    p_bucket_hash, 1, now(), now() + make_interval(secs => v_window)
  )
  ON CONFLICT (bucket_hash) DO UPDATE
  SET request_count = CASE
        WHEN app.request_rate_limits.expires_at <= now() THEN 1
        ELSE LEAST(app.request_rate_limits.request_count + 1, v_limit + 1)
      END,
      window_started_at = CASE
        WHEN app.request_rate_limits.expires_at <= now() THEN now()
        ELSE app.request_rate_limits.window_started_at
      END,
      expires_at = CASE
        WHEN app.request_rate_limits.expires_at <= now() THEN now() + make_interval(secs => v_window)
        ELSE app.request_rate_limits.expires_at
      END
  RETURNING request_count <= v_limit INTO v_allowed;

  DELETE FROM app.request_rate_limits
  WHERE expires_at < now() - interval '1 day';

  RETURN v_allowed;
END
$$;

REVOKE ALL ON FUNCTION app.consume_request_rate_limit(text,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.consume_request_rate_limit(text,integer,integer) TO kitchenmum_app;

COMMIT;

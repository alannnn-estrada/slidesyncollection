-- Run this in Supabase SQL editor

CREATE TABLE sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id       uuid REFERENCES auth.users NOT NULL,
  title         text NOT NULL,
  code          text UNIQUE NOT NULL,
  status        text DEFAULT 'waiting' CHECK (status IN ('waiting','live','ended')),
  current_slide int DEFAULT 0,
  total_slides  int DEFAULT 0,
  created_at    timestamptz DEFAULT now()
);

CREATE TABLE slides (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  uuid REFERENCES sessions ON DELETE CASCADE,
  slide_index int NOT NULL,
  content     text NOT NULL
);

CREATE TABLE guests (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  uuid REFERENCES sessions ON DELETE CASCADE,
  fingerprint text NOT NULL,
  ip          text,
  nickname    text,
  joined_at   timestamptz DEFAULT now(),
  last_seen   timestamptz DEFAULT now(),
  UNIQUE(session_id, fingerprint)
);

CREATE TABLE polls (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  uuid REFERENCES sessions ON DELETE CASCADE,
  slide_index int,
  question    text NOT NULL,
  options     jsonb NOT NULL,
  is_active   boolean DEFAULT false,
  created_at  timestamptz DEFAULT now()
);

CREATE TABLE poll_votes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id     uuid REFERENCES polls ON DELETE CASCADE,
  guest_id    uuid REFERENCES guests ON DELETE CASCADE,
  option_id   text NOT NULL,
  created_at  timestamptz DEFAULT now(),
  UNIQUE(poll_id, guest_id)
);

-- Enable Realtime for slide sync and polls
ALTER PUBLICATION supabase_realtime ADD TABLE sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE polls;
ALTER PUBLICATION supabase_realtime ADD TABLE poll_votes;
ALTER PUBLICATION supabase_realtime ADD TABLE guests;

-- RLS
ALTER TABLE sessions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE slides    ENABLE ROW LEVEL SECURITY;
ALTER TABLE guests    ENABLE ROW LEVEL SECURITY;
ALTER TABLE polls     ENABLE ROW LEVEL SECURITY;
ALTER TABLE poll_votes ENABLE ROW LEVEL SECURITY;

-- sessions: host owns row
CREATE POLICY "host_all" ON sessions FOR ALL USING (host_id = auth.uid());
CREATE POLICY "guest_read" ON sessions FOR SELECT USING (true);

-- slides: anyone reads, host inserts
CREATE POLICY "anyone_read" ON slides FOR SELECT USING (true);
CREATE POLICY "host_insert" ON slides FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM sessions WHERE id = session_id AND host_id = auth.uid())
);

-- guests: anyone inserts/reads
CREATE POLICY "anyone_all" ON guests FOR ALL USING (true);

-- polls: anyone reads, host inserts/updates
CREATE POLICY "anyone_read" ON polls FOR SELECT USING (true);
CREATE POLICY "host_write" ON polls FOR ALL USING (
  EXISTS (SELECT 1 FROM sessions WHERE id = session_id AND host_id = auth.uid())
);

-- poll_votes: anyone inserts/reads
CREATE POLICY "anyone_all" ON poll_votes FOR ALL USING (true);

ALTER TABLE sessions ADD COLUMN IF NOT EXISTS confetti_slide int;

ALTER TABLE slides ADD COLUMN IF NOT EXISTS notes text;

ALTER TABLE sessions ADD COLUMN IF NOT EXISTS is_public boolean DEFAULT true;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS join_password text;
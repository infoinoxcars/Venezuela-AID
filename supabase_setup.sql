-- ====================================================================
-- ALERTAVE / VENEZUELA-AID v2.0 - SUPABASE DATABASE SETUP SCRIPT
-- ====================================================================
-- Instructions:
-- 1. Log into your Supabase project dashboard (https://supabase.com).
-- 2. Navigate to the "SQL Editor" tab on the left sidebar.
-- 3. Paste this entire script into the editor and click "Run".
-- ====================================================================

-- 1. Create Reports Table (v2.0 Schema)
CREATE TABLE IF NOT EXISTS public.reports (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    cedula TEXT,
    status TEXT NOT NULL CHECK (status IN ('Missing', 'Found', 'Hospitalized', 'Safe', 'Detained', 'Released', 'Deceased')),
    last_seen_location JSONB NOT NULL,
    photo_url TEXT,
    reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reported_by JSONB NOT NULL,
    medical_condition TEXT,
    triage_status TEXT NOT NULL DEFAULT 'Public' CHECK (triage_status IN ('Pending', 'Approved', 'Rejected', 'Public')),
    verification_score INTEGER DEFAULT 1,
    upvotes INTEGER DEFAULT 0,
    flags INTEGER DEFAULT 0,
    timeline JSONB DEFAULT '[]'::jsonb,
    merged_into_id TEXT DEFAULT NULL,
    potential_duplicates JSONB DEFAULT '[]'::jsonb
);

-- Ensure v2.0 columns exist if table was previously created in v1.0
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS cedula TEXT;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS verification_score INTEGER DEFAULT 1;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS upvotes INTEGER DEFAULT 0;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS flags INTEGER DEFAULT 0;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS timeline JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS merged_into_id TEXT DEFAULT NULL;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS potential_duplicates JSONB DEFAULT '[]'::jsonb;

-- Update status check constraint if altering existing table
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_status_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_status_check CHECK (status IN ('Missing', 'Found', 'Hospitalized', 'Safe', 'Detained', 'Released', 'Deceased'));

-- Update triage_status check constraint if altering existing table
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_triage_status_check;
ALTER TABLE public.reports ALTER COLUMN triage_status SET DEFAULT 'Public';
ALTER TABLE public.reports ADD CONSTRAINT reports_triage_status_check CHECK (triage_status IN ('Pending', 'Approved', 'Rejected', 'Public'));

-- 2. Add Performance Indexes
CREATE INDEX IF NOT EXISTS idx_reports_triage_status ON public.reports(triage_status);
CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_reported_at ON public.reports(reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_merged_into_id ON public.reports(merged_into_id);
CREATE INDEX IF NOT EXISTS idx_reports_verification_score ON public.reports(verification_score DESC);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- 4. Create RLS Policies (v2.0 Decentralized Community Consensus Architecture)

-- Policy A: Allow public anonymous and authenticated users to READ all public reports (not merged, flags < 3)
DROP POLICY IF EXISTS "Allow public read of approved reports" ON public.reports;
DROP POLICY IF EXISTS "Allow public read of active reports" ON public.reports;
CREATE POLICY "Allow public read of active reports"
ON public.reports
FOR SELECT
TO anon, authenticated
USING (merged_into_id IS NULL AND flags < 3);

-- Policy B: Allow public anonymous and authenticated users to INSERT reports freely without admin triage bottlenecks
DROP POLICY IF EXISTS "Allow public insert of pending reports" ON public.reports;
DROP POLICY IF EXISTS "Allow public insert of reports" ON public.reports;
CREATE POLICY "Allow public insert of reports"
ON public.reports
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Policy C: Allow authenticated coordinators/admins to READ ALL reports (including merged and flagged)
DROP POLICY IF EXISTS "Allow authenticated read all reports" ON public.reports;
CREATE POLICY "Allow authenticated read all reports"
ON public.reports
FOR SELECT
TO authenticated
USING (true);

-- Policy D: Allow authenticated coordinators/admins to UPDATE reports
DROP POLICY IF EXISTS "Allow authenticated update reports" ON public.reports;
CREATE POLICY "Allow authenticated update reports"
ON public.reports
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- Policy E: Allow authenticated coordinators/admins to DELETE reports (e.g. spam removal)
DROP POLICY IF EXISTS "Allow authenticated delete reports" ON public.reports;
CREATE POLICY "Allow authenticated delete reports"
ON public.reports
FOR DELETE
TO authenticated
USING (true);

-- 5. Create PostgreSQL RPC Functions for Community Consensus (v2.0)

-- Function A: vote_on_report
-- Increments upvotes (if vote_type = 'upvote') or flags (if vote_type = 'flag'), updates verification_score = 1 + upvotes - flags, and returns updated score.
CREATE OR REPLACE FUNCTION public.vote_on_report(
    report_id TEXT,
    vote_type TEXT,
    user_token TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    new_score INTEGER;
BEGIN
    IF vote_type = 'upvote' THEN
        UPDATE public.reports
        SET upvotes = upvotes + 1
        WHERE id = report_id;
    ELSIF vote_type = 'flag' THEN
        UPDATE public.reports
        SET flags = flags + 1
        WHERE id = report_id;
    ELSE
        RAISE EXCEPTION 'Invalid vote_type: %. Must be upvote or flag', vote_type;
    END IF;

    UPDATE public.reports
    SET verification_score = 1 + upvotes - flags
    WHERE id = report_id
    RETURNING verification_score INTO new_score;

    RETURN COALESCE(new_score, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.vote_on_report(TEXT, TEXT, TEXT) TO anon, authenticated;

-- Function B: add_timeline_event
-- Appends a new event object to the timeline JSONB array of the specified report.
CREATE OR REPLACE FUNCTION public.add_timeline_event(
    report_id TEXT,
    event_data JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    updated_timeline JSONB;
BEGIN
    UPDATE public.reports
    SET timeline = COALESCE(timeline, '[]'::jsonb) || jsonb_build_array(event_data)
    WHERE id = report_id
    RETURNING timeline INTO updated_timeline;

    RETURN COALESCE(updated_timeline, '[]'::jsonb);
END;
$$;

GRANT EXECUTE ON FUNCTION public.add_timeline_event(TEXT, JSONB) TO anon, authenticated;

-- Function C: suggest_merge
-- Appends target_id to potential_duplicates of source_id.
CREATE OR REPLACE FUNCTION public.suggest_merge(
    source_id TEXT,
    target_id TEXT,
    user_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    updated_duplicates JSONB;
BEGIN
    UPDATE public.reports
    SET potential_duplicates = CASE 
        WHEN COALESCE(potential_duplicates, '[]'::jsonb) @> jsonb_build_array(target_id::text) THEN COALESCE(potential_duplicates, '[]'::jsonb)
        ELSE COALESCE(potential_duplicates, '[]'::jsonb) || jsonb_build_array(target_id::text)
    END
    WHERE id = source_id
    RETURNING potential_duplicates INTO updated_duplicates;

    RETURN COALESCE(updated_duplicates, '[]'::jsonb);
END;
$$;

GRANT EXECUTE ON FUNCTION public.suggest_merge(TEXT, TEXT, TEXT) TO anon, authenticated;

-- 6. Insert Initial Seed Data (v2.0 Schema)
INSERT INTO public.reports (
    id, full_name, cedula, status, last_seen_location, photo_url, reported_at, reported_by, 
    medical_condition, triage_status, verification_score, upvotes, flags, timeline, merged_into_id, potential_duplicates
)
VALUES 
(
  '1',
  'Juan Carlos Pérez',
  'V-15234890',
  'Missing',
  '{"latitude": 10.6012, "longitude": -66.9312, "description": "Near Plaza Bolívar, La Guaira (under collapsing structure)"}'::jsonb,
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
  '2026-06-30T14:32:00Z',
  '{"name": "Ana Pérez (Sister)", "contact": "+58 412-555-0123"}'::jsonb,
  'Requires daily insulin. Had minor scrapes on arm when last seen.',
  'Approved',
  5,
  4,
  0,
  '[{"id": "t1-1", "timestamp": "2026-06-30T14:32:00Z", "type": "status_change", "content": "Initial missing report filed after collapsing structure near Plaza Bolívar.", "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200", "authorToken": "anon_token_sister_ana", "upvotes": 2, "flags": 0}, {"id": "t1-2", "timestamp": "2026-06-30T18:15:00Z", "type": "sighting", "content": "Neighbor saw someone matching his description walking towards Calle Real looking disoriented.", "photoUrl": null, "authorToken": "anon_token_neighbor_jose", "upvotes": 2, "flags": 0}]'::jsonb,
  NULL,
  '[]'::jsonb
),
(
  '2',
  'Maria Valentina Gomez',
  'V-28901234',
  'Found',
  '{"latitude": 10.5985, "longitude": -66.9284, "description": "Evacuated to Hospital San José, La Guaira"}'::jsonb,
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=200',
  '2026-06-30T15:10:00Z',
  '{"name": "Carlos Gomez (Father)", "contact": "+58 424-555-0987"}'::jsonb,
  'Dehydrated but otherwise stable and responsive.',
  'Approved',
  3,
  2,
  0,
  '[{"id": "t2-1", "timestamp": "2026-06-30T15:10:00Z", "type": "sighting", "content": "Evacuated by civil defense volunteers to Hospital San José.", "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=200", "authorToken": "anon_token_father_carlos", "upvotes": 1, "flags": 0}, {"id": "t2-2", "timestamp": "2026-06-30T17:30:00Z", "type": "corroboration", "content": "Hospital staff confirmed admission and stable condition.", "photoUrl": null, "authorToken": "anon_token_medic_sanjose", "upvotes": 1, "flags": 0}]'::jsonb,
  NULL,
  '[]'::jsonb
),
(
  '3',
  'Diego Alejandro Lopez',
  'V-19876543',
  'Missing',
  '{"latitude": 10.6120, "longitude": -66.8850, "description": "Walking near Macuto Beach area after the shaking stopped"}'::jsonb,
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=200',
  '2026-07-01T01:15:00Z',
  '{"name": "Sofia Lopez (Wife)", "contact": "+58 414-555-4433"}'::jsonb,
  'No pre-existing conditions. Wearing a blue t-shirt and grey shorts.',
  'Pending',
  1,
  1,
  1,
  '[{"id": "t3-1", "timestamp": "2026-07-01T01:15:00Z", "type": "status_change", "content": "Reported missing by wife after last being seen walking near Macuto Beach.", "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=200", "authorToken": "anon_token_wife_sofia", "upvotes": 1, "flags": 0}]'::jsonb,
  NULL,
  '[]'::jsonb
),
(
  '4',
  'Elena Rostova',
  'E-84392018',
  'Hospitalized',
  '{"latitude": 10.5950, "longitude": -66.9350, "description": "La Guaira General Clinic"}'::jsonb,
  'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=200',
  '2026-07-01T01:45:00Z',
  '{"name": "Dr. Luis Ramirez", "contact": "lramirez@guairaclinic.ve"}'::jsonb,
  'Recovering from concussion. Stable condition.',
  'Approved',
  4,
  3,
  0,
  '[{"id": "t4-1", "timestamp": "2026-07-01T01:45:00Z", "type": "status_change", "content": "Admitted to La Guaira General Clinic recovering from concussion.", "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=200", "authorToken": "anon_token_dr_ramirez", "upvotes": 2, "flags": 0}, {"id": "t4-2", "timestamp": "2026-07-01T09:00:00Z", "type": "corroboration", "content": "Patient regained full consciousness and contacted family members.", "photoUrl": null, "authorToken": "anon_token_nurse_beatriz", "upvotes": 1, "flags": 0}]'::jsonb,
  NULL,
  '[]'::jsonb
),
(
  '5',
  'Carlos Eduardo Mendoza',
  'V-17654321',
  'Detained',
  '{"latitude": 10.4916, "longitude": -66.9036, "description": "Taken into custody during peaceful gathering in Plaza Altamira, reportedly transferred to El Helicoide SEBIN facility"}'::jsonb,
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&q=80&w=200',
  '2026-07-01T10:30:00Z',
  '{"name": "Foro Penal Legal Coordinator", "contact": "contacto@foropenal.com"}'::jsonb,
  'Hypertension, requires daily Enalapril. Family denied access to deliver medication.',
  'Public',
  8,
  7,
  0,
  '[{"id": "t5-1", "timestamp": "2026-07-01T10:30:00Z", "type": "status_change", "content": "Detained by security forces at Plaza Altamira during community solidarity gathering.", "photoUrl": "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&q=80&w=200", "authorToken": "anon_token_legal_monitor", "upvotes": 4, "flags": 0}, {"id": "t5-2", "timestamp": "2026-07-01T16:20:00Z", "type": "sighting", "content": "Witness reported seeing transport vehicle arriving at El Helicoide facility in Caracas.", "photoUrl": null, "authorToken": "anon_token_caracas_watch", "upvotes": 3, "flags": 0}]'::jsonb,
  NULL,
  '[]'::jsonb
),
(
  '6',
  'Andrea Paola Rodríguez',
  'V-24567890',
  'Released',
  '{"latitude": 10.2311, "longitude": -66.7519, "description": "Released outside Yare III Prison facility, currently safely reunited with family in Charallave"}'::jsonb,
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
  '2026-07-01T14:00:00Z',
  '{"name": "Marcos Rodríguez (Brother)", "contact": "+58 412-888-7766"}'::jsonb,
  'Exhausted and mild respiratory inflammation, receiving medical evaluation at home.',
  'Public',
  12,
  11,
  0,
  '[{"id": "t6-1", "timestamp": "2026-06-28T09:15:00Z", "type": "status_change", "content": "Originally reported detained following neighborhood sweep in La Guaira.", "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200", "authorToken": "anon_token_brother_marcos", "upvotes": 5, "flags": 0}, {"id": "t6-2", "timestamp": "2026-07-01T14:00:00Z", "type": "status_change", "content": "Released from Yare facility with preliminary hearing scheduled. Reunited with family.", "photoUrl": null, "authorToken": "anon_token_brother_marcos", "upvotes": 6, "flags": 0}]'::jsonb,
  NULL,
  '[]'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  cedula = EXCLUDED.cedula,
  status = EXCLUDED.status,
  last_seen_location = EXCLUDED.last_seen_location,
  photo_url = EXCLUDED.photo_url,
  reported_at = EXCLUDED.reported_at,
  reported_by = EXCLUDED.reported_by,
  medical_condition = EXCLUDED.medical_condition,
  triage_status = EXCLUDED.triage_status,
  verification_score = EXCLUDED.verification_score,
  upvotes = EXCLUDED.upvotes,
  flags = EXCLUDED.flags,
  timeline = EXCLUDED.timeline,
  merged_into_id = EXCLUDED.merged_into_id,
  potential_duplicates = EXCLUDED.potential_duplicates;

-- ImageRush Master Schema Migration Script
-- Target Database: Supabase PostgreSQL (15+)
-- Author: Lead Software Architect

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Define Custom Custom Types and Enums
CREATE TYPE app_role AS ENUM ('user', 'moderator', 'admin', 'super_admin');
CREATE TYPE subscription_status_enum AS ENUM ('active', 'trialing', 'past_due', 'canceled', 'unpaid', 'paused');
CREATE TYPE font_source_enum AS ENUM ('google', 'custom', 'system');
CREATE TYPE visibility_tier_enum AS ENUM ('all', 'premium');


-- -------------------------------------------------------------
-- 1. Table: tenants
-- Description: Central tenant registration table. Every account, organization, or personal namespace maps to a tenant record.
-- -------------------------------------------------------------
CREATE TABLE public.tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL CHECK (char_length(name) >= 3),
    slug VARCHAR(255) NOT NULL UNIQUE CHECK (char_length(slug) >= 3 AND slug ~ '^[a-z0-9\-]+$'),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
);

COMMENT ON TABLE public.tenants IS 'Central organization unit tracking multiple accounts and workspaces.';
COMMENT ON COLUMN public.tenants.id IS 'Primary UUID key identifying the tenant organization.';
COMMENT ON COLUMN public.tenants.name IS 'Human readable name of the tenant or team.';
COMMENT ON COLUMN public.tenants.slug IS 'URL slug segment used for workspace subdomain or path routing.';

-- -------------------------------------------------------------
-- 2. Table: users_public
-- Description: Public profiles for all users. Visible globally (with appropriate username controls).
-- -------------------------------------------------------------
CREATE TABLE public.users_public (
    id UUID PRIMARY KEY, -- References auth.users(id)
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
    username VARCHAR(30) NOT NULL UNIQUE CHECK (char_length(username) >= 3 AND username ~ '^[a-zA-Z0-9\_]+$'),
    display_name VARCHAR(100) NOT NULL DEFAULT '',
    avatar_url TEXT DEFAULT '',
    bio VARCHAR(250) DEFAULT '',
    role app_role NOT NULL DEFAULT 'user',
    discord_id VARCHAR(50) DEFAULT NULL,
    custom_domain VARCHAR(255) DEFAULT NULL UNIQUE CHECK (custom_domain ~ '^[a-z0-9]+([\-\.]{1}[a-z0-9]+)*\.[a-z]{2,5}$'),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.users_public IS 'Public directory containing non-sensitive profile mappings for registered users.';
COMMENT ON COLUMN public.users_public.id IS 'Identical to auth.users.id representing the system authentication node.';
COMMENT ON COLUMN public.users_public.tenant_id IS 'Unique identifier to link users to their respective tenant workspace.';
COMMENT ON COLUMN public.users_public.username IS 'Alphanumeric handle used for profiles and routes.';

-- -------------------------------------------------------------
-- 3. Table: users_private
-- Description: Highly sensitive user metadata, including billing preferences and security flags.
-- -------------------------------------------------------------
CREATE TABLE public.users_private (
    id UUID PRIMARY KEY REFERENCES public.users_public(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
    email VARCHAR(255) DEFAULT NULL UNIQUE CHECK (email ~* '^[A-Za-z0-9._%-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$'),
    phone VARCHAR(30) DEFAULT NULL,
    stripe_customer_id VARCHAR(100) DEFAULT NULL UNIQUE,
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    role VARCHAR(50) NOT NULL DEFAULT 'free',
    preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address INET DEFAULT NULL,
    last_login TIMESTAMP WITH TIME ZONE DEFAULT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.users_private IS 'Private schema repository for secure customer data, integration links, and parameters.';

-- -------------------------------------------------------------
-- 4. Table: usernames
-- Description: Directory of claimed handles and reserved terms to prevent impersonation.
-- -------------------------------------------------------------
CREATE TABLE public.usernames (
    username VARCHAR(30) PRIMARY KEY CHECK (char_length(username) >= 3 AND username ~ '^[a-zA-Z0-9\_]+$'),
    user_id UUID REFERENCES public.users_public(id) ON DELETE SET NULL,
    reserved BOOLEAN NOT NULL DEFAULT FALSE,
    claimed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.usernames IS 'Global record index auditing all registered handles, system blocks, and reserved names.';

-- -------------------------------------------------------------
-- 5. Table: templates
-- Description: Saved visual compositions, layout layers, dimensions, and visual templates.
-- -------------------------------------------------------------
CREATE TABLE public.templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL CHECK (char_length(title) >= 1),
    description TEXT DEFAULT '',
    thumbnail_url TEXT DEFAULT '',
    canvas_json JSONB NOT NULL DEFAULT '{"layers": [], "version": "1.0.0"}'::jsonb,
    width INTEGER NOT NULL CHECK (width >= 100 AND width <= 8192),
    height INTEGER NOT NULL CHECK (height >= 100 AND height <= 8192),
    aspect_ratio VARCHAR(20) NOT NULL DEFAULT '16:9',
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    showcase_on_landing BOOLEAN NOT NULL DEFAULT FALSE,
    category VARCHAR(100) DEFAULT NULL,
    visibility_tier visibility_tier_enum NOT NULL DEFAULT 'all',
    settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES public.users_public(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES public.users_public(id) ON DELETE SET NULL,
    clones_count INTEGER NOT NULL DEFAULT 0 CHECK (clones_count >= 0),
    views_count INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.templates IS 'Canvas structures storing structural details and layers representing visual layouts.';

-- -------------------------------------------------------------
-- 6. Table: text_presets
-- Description: Custom user-defined styling templates for quick text insertions.
-- -------------------------------------------------------------
CREATE TABLE public.text_presets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL CHECK (char_length(name) >= 1),
    font_family VARCHAR(100) NOT NULL DEFAULT 'Inter',
    font_size INTEGER NOT NULL DEFAULT 32 CHECK (font_size >= 8 AND font_size <= 500),
    font_weight VARCHAR(20) NOT NULL DEFAULT 'normal',
    font_style VARCHAR(20) NOT NULL DEFAULT 'normal',
    fill_color VARCHAR(30) NOT NULL DEFAULT '#ffffff',
    stroke_color VARCHAR(30) DEFAULT NULL,
    stroke_width INTEGER DEFAULT 0 CHECK (stroke_width >= 0 AND stroke_width <= 50),
    shadow_color VARCHAR(30) DEFAULT NULL,
    shadow_blur INTEGER DEFAULT 0 CHECK (shadow_blur >= 0 AND shadow_blur <= 100),
    shadow_offset_x INTEGER DEFAULT 0,
    shadow_offset_y INTEGER DEFAULT 0,
    letter_spacing NUMERIC(4,2) DEFAULT 0.00,
    line_height NUMERIC(3,2) DEFAULT 1.20,
    align VARCHAR(20) NOT NULL DEFAULT 'center' CHECK (align IN ('left', 'center', 'right', 'justify')),
    visibility_tier visibility_tier_enum NOT NULL DEFAULT 'all',
    effects_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -------------------------------------------------------------
-- 7. Table: fonts
-- Description: Custom typography upload index and Google Fonts reference directories.
-- -------------------------------------------------------------
CREATE TABLE public.fonts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE, -- Null represents global system fonts
    name VARCHAR(100) NOT NULL CHECK (char_length(name) >= 1),
    family VARCHAR(100) NOT NULL CHECK (char_length(family) >= 1),
    url TEXT NOT NULL CHECK (url ~* '^https?://[a-zA-Z0-9\-\.]+\.[a-zA-Z]{2,}(/.*)?$'),
    weight VARCHAR(20) NOT NULL DEFAULT '400',
    style VARCHAR(20) NOT NULL DEFAULT 'normal',
    source font_source_enum NOT NULL DEFAULT 'google',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -------------------------------------------------------------
-- 8. Table: subscriptions
-- Description: Stripe subscription states mapped to tenants.
-- -------------------------------------------------------------
CREATE TABLE public.subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES public.users_public(id) ON DELETE RESTRICT,
    stripe_subscription_id VARCHAR(255) NOT NULL UNIQUE,
    status subscription_status_enum NOT NULL DEFAULT 'trialing',
    price_id VARCHAR(255) NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
    current_period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -------------------------------------------------------------
-- 9. Table: billing_credits
-- Description: Virtual credits used for exports and operations.
-- -------------------------------------------------------------
CREATE TABLE public.billing_credits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users_public(id) ON DELETE RESTRICT,
    balance NUMERIC(12,4) NOT NULL DEFAULT 100.0000 CHECK (balance >= 0.0000),
    allocated NUMERIC(12,4) NOT NULL DEFAULT 100.0000 CHECK (allocated >= 0.0000),
    used NUMERIC(12,4) NOT NULL DEFAULT 0.0000 CHECK (used >= 0.0000),
    recurring_allowance NUMERIC(12,4) NOT NULL DEFAULT 100.0000 CHECK (recurring_allowance >= 0.0000),
    one_time_allowance NUMERIC(12,4) NOT NULL DEFAULT 0.0000 CHECK (one_time_allowance >= 0.0000),
    last_reset_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -------------------------------------------------------------
-- 10. Table: processed_webhook_events
-- Description: Ledger tracking processed Stripe webhook event IDs to prevent replay attacks.
-- -------------------------------------------------------------
CREATE TABLE public.processed_webhook_events (
    id VARCHAR(255) PRIMARY KEY,
    processed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.processed_webhook_events IS 'Ledger auditing Stripe event IDs to guarantee webhook idempotency.';

-- -------------------------------------------------------------
-- Performance Optimizations: Indexes (Exhaustive Definitions)
-- -------------------------------------------------------------

-- Indexes for public profiles
CREATE INDEX idx_users_public_tenant ON public.users_public(tenant_id);
CREATE INDEX idx_users_public_discord ON public.users_public(discord_id) WHERE discord_id IS NOT NULL;
CREATE INDEX idx_users_public_username_lower ON public.users_public (LOWER(username));

-- Indexes for private customer keys
CREATE INDEX idx_users_private_stripe ON public.users_private(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;

-- Composite indexes on tenant tables with tenant_id leading
CREATE INDEX idx_templates_tenant_created ON public.templates(tenant_id, created_at DESC);
CREATE INDEX idx_templates_tenant_public ON public.templates(tenant_id) WHERE is_public = TRUE;
CREATE INDEX idx_templates_canvas_gin ON public.templates USING gin (canvas_json);
CREATE INDEX idx_templates_category ON public.templates(category) WHERE category IS NOT NULL;

-- Indexes for font styling overrides
CREATE INDEX idx_text_presets_tenant_name ON public.text_presets(tenant_id, name);

-- Indexes for typography library
CREATE INDEX idx_fonts_tenant_family ON public.fonts(tenant_id, family);
CREATE INDEX idx_fonts_global ON public.fonts(family) WHERE tenant_id IS NULL;

-- Indexes for billing tracking
CREATE INDEX idx_subscriptions_tenant ON public.subscriptions(tenant_id);
CREATE INDEX idx_subscriptions_status ON public.subscriptions(status);
CREATE INDEX idx_billing_credits_tenant ON public.billing_credits(tenant_id);
CREATE INDEX idx_billing_credits_balance ON public.billing_credits(balance);

-- -------------------------------------------------------------
-- Common Trigger Functions
-- -------------------------------------------------------------

-- Update Updated At Timestamp Function
CREATE OR REPLACE FUNCTION public.fn_update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply Updated At triggers to tables
CREATE TRIGGER tr_tenants_timestamp BEFORE UPDATE ON public.tenants FOR EACH ROW EXECUTE FUNCTION public.fn_update_timestamp();
CREATE TRIGGER tr_users_public_timestamp BEFORE UPDATE ON public.users_public FOR EACH ROW EXECUTE FUNCTION public.fn_update_timestamp();
CREATE TRIGGER tr_users_private_timestamp BEFORE UPDATE ON public.users_private FOR EACH ROW EXECUTE FUNCTION public.fn_update_timestamp();
CREATE TRIGGER tr_templates_timestamp BEFORE UPDATE ON public.templates FOR EACH ROW EXECUTE FUNCTION public.fn_update_timestamp();
CREATE TRIGGER tr_text_presets_timestamp BEFORE UPDATE ON public.text_presets FOR EACH ROW EXECUTE FUNCTION public.fn_update_timestamp();
CREATE TRIGGER tr_fonts_timestamp BEFORE UPDATE ON public.fonts FOR EACH ROW EXECUTE FUNCTION public.fn_update_timestamp();
CREATE TRIGGER tr_subscriptions_timestamp BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.fn_update_timestamp();
CREATE TRIGGER tr_billing_credits_timestamp BEFORE UPDATE ON public.billing_credits FOR EACH ROW EXECUTE FUNCTION public.fn_update_timestamp();

-- -------------------------------------------------------------
-- Auth Trigger & Automations
-- Description: Automates provisioning of tenants and profile synchronization when users register in auth.users.
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_handle_new_user_registration()
RETURNS TRIGGER AS $$
DECLARE
    v_tenant_id UUID;
    v_clean_username VARCHAR(30);
    v_base_username VARCHAR(30);
    v_counter INTEGER := 1;
BEGIN
    -- Extract initial display handle from email
    v_base_username := SUBSTRING(NEW.email FROM '^[A-Za-z0-9\_]+');
    IF v_base_username IS NULL OR char_length(v_base_username) < 3 THEN
        v_base_username := 'user_' || SUBSTRING(uuid_generate_v4()::text FROM 1 FOR 8);
    END IF;
    
    v_clean_username := LOWER(v_base_username);
    
    -- Deduplicate handles
    WHILE EXISTS (SELECT 1 FROM public.usernames WHERE username = v_clean_username) LOOP
        v_clean_username := LOWER(SUBSTRING(v_base_username FROM 1 FOR 25) || v_counter::text);
        v_counter := v_counter + 1;
    END LOOP;

    -- Provision default Tenant record
    INSERT INTO public.tenants (name, slug)
    VALUES (
        COALESCE(NEW.raw_user_meta_data->>'full_name', v_clean_username || ' Organization'),
        v_clean_username || '-workspace'
    )
    RETURNING id INTO v_tenant_id;

    -- Register Username reservation
    INSERT INTO public.usernames (username, user_id, reserved)
    VALUES (v_clean_username, NEW.id, FALSE);

    -- Setup Public user context
    INSERT INTO public.users_public (id, tenant_id, username, display_name, avatar_url, role)
    VALUES (
        NEW.id,
        v_tenant_id,
        v_clean_username,
        COALESCE(NEW.raw_user_meta_data->>'full_name', v_clean_username),
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', ''),
        'user'
    );

    -- Setup Private billing and settings workspace
    INSERT INTO public.users_private (id, tenant_id, email, phone, is_admin, preferences)
    VALUES (
        NEW.id,
        v_tenant_id,
        NEW.email,
        NEW.phone,
        FALSE,
        '{"theme": "dark", "notifications": {"email": true, "push": false}}'::jsonb
    );

    -- Allocate registration credit balances
    INSERT INTO public.billing_credits (tenant_id, user_id, balance, allocated, used, recurring_allowance, one_time_allowance)
    VALUES (
        v_tenant_id,
        NEW.id,
        50.0000, -- 50 startup bonus credits
        50.0000,
        0.0000,
        50.0000,
        0.0000
    );

    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'User initialization failed for email %: %', NEW.email, SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bind User Registration Trigger
CREATE OR REPLACE TRIGGER tr_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.fn_handle_new_user_registration();

-- -------------------------------------------------------------
-- Row-Level Security Rules (Exhaustive Mapping)
-- -------------------------------------------------------------

-- Helper function to resolve tenant ID from JWT claims or session
CREATE OR REPLACE FUNCTION public.get_jwt_tenant_id()
RETURNS UUID AS $$
DECLARE
    v_tenant_id TEXT;
BEGIN
    -- 1. Check JWT app_metadata
    v_tenant_id := auth.jwt() -> 'app_metadata' ->> 'tenant_id';
    
    -- 2. Check JWT user_metadata
    IF v_tenant_id IS NULL OR v_tenant_id = '' THEN
        v_tenant_id := auth.jwt() -> 'user_metadata' ->> 'tenant_id';
    END IF;
    
    -- 3. Check JWT root claim
    IF v_tenant_id IS NULL OR v_tenant_id = '' THEN
        v_tenant_id := auth.jwt() ->> 'tenant_id';
    END IF;
    
    -- 4. Session fallback
    IF v_tenant_id IS NULL OR v_tenant_id = '' THEN
        v_tenant_id := current_setting('app.current_tenant_id', true);
    END IF;
    
    IF v_tenant_id IS NULL OR v_tenant_id = '' THEN
        RETURN NULL;
    END IF;
    
    RETURN v_tenant_id::uuid;
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Force RLS validation rules
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users_public ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users_private ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usernames ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.text_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fonts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processed_webhook_events ENABLE ROW LEVEL SECURITY;

-- 1. Tenants security rules
CREATE POLICY tenant_select_policy ON public.tenants
    FOR SELECT
    USING (id = public.get_jwt_tenant_id());

CREATE POLICY tenant_update_policy ON public.tenants
    FOR UPDATE
    USING (id = public.get_jwt_tenant_id())
    WITH CHECK (id = public.get_jwt_tenant_id());

-- 2. Users Public security rules
CREATE POLICY users_public_select ON public.users_public
    FOR SELECT
    USING (TRUE); -- Profiles are publicly readable

CREATE POLICY users_public_write ON public.users_public
    FOR ALL
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- 3. Users Private security rules
DROP POLICY IF EXISTS users_private_all ON public.users_private;

CREATE POLICY users_private_select ON public.users_private
    FOR SELECT
    USING (id = auth.uid());

CREATE POLICY users_private_insert ON public.users_private
    FOR INSERT
    WITH CHECK (id = auth.uid() AND tenant_id = public.get_jwt_tenant_id());

CREATE POLICY users_private_update ON public.users_private
    FOR UPDATE
    USING (
        current_setting('role', true) IN ('service_role', 'postgres')
        OR current_user IN ('service_role', 'postgres', 'supabase_admin')
        OR (
            auth.uid() IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.users_public
                WHERE users_public.id = auth.uid() AND users_public.role = 'admin'
            )
        )
    );

CREATE POLICY users_private_delete ON public.users_private
    FOR DELETE
    USING (
        current_setting('role', true) IN ('service_role', 'postgres')
        OR current_user IN ('service_role', 'postgres', 'supabase_admin')
        OR (
            auth.uid() IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.users_public
                WHERE users_public.id = auth.uid() AND users_public.role = 'admin'
            )
        )
    );

-- 4. Usernames database rules
CREATE POLICY usernames_select ON public.usernames
    FOR SELECT
    USING (TRUE); -- Anyone can check availability

CREATE POLICY usernames_write ON public.usernames
    FOR ALL
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- 5. Templates security rules
CREATE POLICY templates_select_rule ON public.templates
    FOR SELECT
    USING (
        tenant_id = public.get_jwt_tenant_id()
        OR is_public = TRUE
    );

DROP POLICY IF EXISTS templates_insert_rule ON public.templates;
CREATE POLICY templates_insert_rule ON public.templates
    FOR INSERT
    WITH CHECK (
        (tenant_id = public.get_jwt_tenant_id() AND (created_by = auth.uid() OR created_by IS NULL))
        OR (
            tenant_id IS NULL
            AND auth.uid() IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.users_public
                WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
            )
        )
    );

DROP POLICY IF EXISTS templates_update_rule ON public.templates;
CREATE POLICY templates_update_rule ON public.templates
    FOR UPDATE
    USING (
        tenant_id = public.get_jwt_tenant_id()
        OR (
            tenant_id IS NULL
            AND auth.uid() IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.users_public
                WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
            )
        )
    )
    WITH CHECK (
        tenant_id = public.get_jwt_tenant_id()
        OR (
            tenant_id IS NULL
            AND auth.uid() IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.users_public
                WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
            )
        )
    );

DROP POLICY IF EXISTS templates_delete_rule ON public.templates;
CREATE POLICY templates_delete_rule ON public.templates
    FOR DELETE
    USING (
        tenant_id = public.get_jwt_tenant_id()
        OR (
            tenant_id IS NULL
            AND auth.uid() IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.users_public
                WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
            )
        )
    );

-- 6. Text Presets security rules (updated for global/nullable tenant support)
DROP POLICY IF EXISTS text_presets_all_rule ON public.text_presets;

CREATE POLICY text_presets_select_rule ON public.text_presets
    FOR SELECT
    USING (
        tenant_id IS NULL 
        OR tenant_id = public.get_jwt_tenant_id()
    );

DROP POLICY IF EXISTS text_presets_write_rule ON public.text_presets;
CREATE POLICY text_presets_write_rule ON public.text_presets
    FOR ALL
    USING (
        tenant_id = public.get_jwt_tenant_id()
        OR (
            tenant_id IS NULL
            AND auth.uid() IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.users_public
                WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
            )
        )
    )
    WITH CHECK (
        tenant_id = public.get_jwt_tenant_id()
        OR (
            tenant_id IS NULL
            AND auth.uid() IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.users_public
                WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
            )
        )
    );

-- 7. Fonts security rules
CREATE POLICY fonts_select_rule ON public.fonts
    FOR SELECT
    USING (
        tenant_id IS NULL 
        OR tenant_id = public.get_jwt_tenant_id()
    );

CREATE POLICY fonts_write_rule ON public.fonts
    FOR ALL
    USING (tenant_id = public.get_jwt_tenant_id())
    WITH CHECK (tenant_id = public.get_jwt_tenant_id());

-- 8. Subscriptions security rules
CREATE POLICY subscriptions_select ON public.subscriptions
    FOR SELECT
    USING (tenant_id = public.get_jwt_tenant_id());

-- 9. Billing Credits security rules
CREATE POLICY billing_credits_select ON public.billing_credits
    FOR SELECT
    USING (tenant_id = public.get_jwt_tenant_id());

-- Note: Deductions and allocations are processed by backend or functions executing as SECURITY DEFINER

-- 10. Atomic Credits Deduction Functions (with Row-Level Lock)
CREATE OR REPLACE FUNCTION public.deduct_credits_atomic(
    p_tenant_id UUID,
    p_user_id UUID,
    p_amount NUMERIC,
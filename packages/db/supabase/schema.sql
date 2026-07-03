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

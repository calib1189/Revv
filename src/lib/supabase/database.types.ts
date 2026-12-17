// Hand-written to match supabase/migrations/0001_init.sql.
// Replace with `supabase gen types typescript --linked` once this project
// is linked to a live Supabase project — do not hand-edit after that.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          display_name: string | null;
          bio: string | null;
          avatar_media_id: string | null;
          is_admin: boolean;
          can_announce: boolean;
          is_verified: boolean;
          is_founder: boolean;
          is_banned: boolean;
          banned_at: string | null;
          onboarded_at: string | null;
          showcased_achievement_ids: string[];
          equipped_name_color: string | null;
          equipped_profile_background: string | null;
          equipped_showcase_frame: string | null;
          equipped_vehicle_name_color: string | null;
          instagram_handle: string | null;
          tiktok_handle: string | null;
          youtube_handle: string | null;
          snapchat_handle: string | null;
          website_url: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          username: string;
          display_name?: string | null;
          bio?: string | null;
          avatar_media_id?: string | null;
          is_admin?: boolean;
          can_announce?: boolean;
          is_verified?: boolean;
          is_founder?: boolean;
          is_banned?: boolean;
          banned_at?: string | null;
          onboarded_at?: string | null;
          showcased_achievement_ids?: string[];
          equipped_name_color?: string | null;
          equipped_profile_background?: string | null;
          equipped_showcase_frame?: string | null;
          equipped_vehicle_name_color?: string | null;
          instagram_handle?: string | null;
          tiktok_handle?: string | null;
          youtube_handle?: string | null;
          snapchat_handle?: string | null;
          website_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          username?: string;
          display_name?: string | null;
          bio?: string | null;
          avatar_media_id?: string | null;
          is_admin?: boolean;
          can_announce?: boolean;
          is_verified?: boolean;
          is_founder?: boolean;
          is_banned?: boolean;
          banned_at?: string | null;
          onboarded_at?: string | null;
          showcased_achievement_ids?: string[];
          equipped_name_color?: string | null;
          equipped_profile_background?: string | null;
          equipped_showcase_frame?: string | null;
          equipped_vehicle_name_color?: string | null;
          instagram_handle?: string | null;
          tiktok_handle?: string | null;
          youtube_handle?: string | null;
          snapchat_handle?: string | null;
          website_url?: string | null;
          created_at?: string;
        };
        Relationships: never[];
      };
      points_ledger: {
        Row: {
          id: string;
          user_id: string;
          amount: number;
          source_type: "achievement" | "challenge" | "purchase" | "admin_grant" | "daily" | "points_pack" | "points_refund" | "instant_rerate" | "referral" | "battle_priority" | "streak_repair" | "tiktok_share";
          source_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          amount: number;
          source_type: "achievement" | "challenge" | "purchase" | "admin_grant" | "daily" | "points_pack" | "points_refund" | "instant_rerate" | "referral" | "battle_priority" | "streak_repair" | "tiktok_share";
          source_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["points_ledger"]["Insert"]>;
        Relationships: never[];
      };
      /** 0110 — points bought with real money. Written by the server only. */
      points_purchases: {
        Row: {
          id: string;
          user_id: string;
          provider: "apple" | "stripe" | "google";
          provider_ref: string;
          pack_id: string;
          points: number;
          amount_cents: number;
          currency: string;
          refunded_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          provider: "apple" | "stripe" | "google";
          provider_ref: string;
          pack_id: string;
          points: number;
          amount_cents: number;
          currency?: string;
          refunded_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["points_purchases"]["Insert"]>;
        Relationships: never[];
      };
      /** 0110 — printed rank decals. Written by the server only. */
      decal_orders: {
        Row: {
          id: string;
          user_id: string;
          vehicle_id: string | null;
          tier: "bronze" | "copper" | "iron" | "silver" | "gold" | "platinum" | "emerald" | "diamond" | "ruby" | "cosmic";
          score: number;
          status: "awaiting_payment" | "paid" | "sent_to_printer" | "failed" | "canceled";
          amount_cents: number;
          stripe_session_id: string | null;
          printer_order_id: string | null;
          error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          vehicle_id?: string | null;
          tier: "bronze" | "copper" | "iron" | "silver" | "gold" | "platinum" | "emerald" | "diamond" | "ruby" | "cosmic";
          score: number;
          status?: "awaiting_payment" | "paid" | "sent_to_printer" | "failed" | "canceled";
          amount_cents: number;
          stripe_session_id?: string | null;
          printer_order_id?: string | null;
          error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["decal_orders"]["Insert"]>;
        Relationships: never[];
      };
      poster_orders: {
        Row: {
          id: string;
          user_id: string;
          vehicle_id: string | null;
          product: "poster_12x16" | "poster_18x24" | "framed_12x18";
          snapshot: Json;
          status: "awaiting_payment" | "paid" | "sent_to_printer" | "failed" | "canceled";
          amount_cents: number;
          stripe_session_id: string | null;
          print_file_path: string | null;
          printer_order_id: string | null;
          error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          vehicle_id?: string | null;
          product: "poster_12x16" | "poster_18x24" | "framed_12x18";
          snapshot: Json;
          status?: "awaiting_payment" | "paid" | "sent_to_printer" | "failed" | "canceled";
          amount_cents: number;
          stripe_session_id?: string | null;
          print_file_path?: string | null;
          printer_order_id?: string | null;
          error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["poster_orders"]["Insert"]>;
        Relationships: never[];
      };
      stories: {
        Row: {
          id: string;
          author_id: string;
          media_id: string;
          caption: string | null;
          design: Json | null;
          created_at: string;
          expires_at: string;
        };
        Insert: {
          id?: string;
          author_id: string;
          media_id: string;
          caption?: string | null;
          design?: Json | null;
          created_at?: string;
          expires_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["stories"]["Insert"]>;
        Relationships: never[];
      };
      message_reactions: {
        Row: {
          message_id: string;
          user_id: string;
          reaction: string;
          created_at: string;
        };
        Insert: {
          message_id: string;
          user_id: string;
          reaction: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["message_reactions"]["Insert"]>;
        Relationships: never[];
      };
      comment_reactions: {
        Row: {
          comment_id: string;
          user_id: string;
          reaction: string;
          created_at: string;
        };
        Insert: {
          comment_id: string;
          user_id: string;
          reaction: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["comment_reactions"]["Insert"]>;
        Relationships: never[];
      };
      announcement_views: {
        Row: {
          user_id: string;
          announcement: string;
          seen_at: string;
        };
        Insert: {
          user_id: string;
          announcement: string;
          seen_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["announcement_views"]["Insert"]>;
        Relationships: never[];
      };
      creator_partners: {
        Row: {
          user_id: string;
          ref_code: string | null;
          referral_share_bps: number;
          referral_months: number;
          sponsorship_share_bps: number;
          merch_share_bps: number;
          started_at: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          ref_code?: string | null;
          referral_share_bps?: number;
          referral_months?: number;
          sponsorship_share_bps?: number;
          merch_share_bps?: number;
          started_at?: string;
          notes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["creator_partners"]["Insert"]>;
        Relationships: never[];
      };
      creator_ledger: {
        Row: {
          id: string;
          partner_id: string;
          kind: "credit" | "payout";
          amount_cents: number;
          note: string;
          happened_at: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          partner_id: string;
          kind: "credit" | "payout";
          amount_cents: number;
          note: string;
          happened_at?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["creator_ledger"]["Insert"]>;
        Relationships: never[];
      };
      referrals: {
        Row: {
          invitee_id: string;
          referrer_id: string;
          source: "link" | "username";
          created_at: string;
        };
        Insert: {
          invitee_id: string;
          referrer_id: string;
          source: "link" | "username";
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["referrals"]["Insert"]>;
        Relationships: never[];
      };
      story_reactions: {
        Row: {
          story_id: string;
          user_id: string;
          reaction: string;
          created_at: string;
        };
        Insert: {
          story_id: string;
          user_id: string;
          reaction: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["story_reactions"]["Insert"]>;
        Relationships: never[];
      };
      story_poll_votes: {
        Row: {
          story_id: string;
          layer_id: string;
          voter_id: string;
          option: number;
          created_at: string;
        };
        Insert: {
          story_id: string;
          layer_id: string;
          voter_id: string;
          option: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["story_poll_votes"]["Insert"]>;
        Relationships: never[];
      };
      story_question_answers: {
        Row: {
          id: string;
          story_id: string;
          layer_id: string;
          responder_id: string;
          body: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          story_id: string;
          layer_id: string;
          responder_id: string;
          body: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["story_question_answers"]["Insert"]>;
        Relationships: never[];
      };
      story_views: {
        Row: {
          story_id: string;
          viewer_id: string;
          viewed_at: string;
        };
        Insert: {
          story_id: string;
          viewer_id: string;
          viewed_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["story_views"]["Insert"]>;
        Relationships: never[];
      };
      tee_orders: {
        Row: {
          id: string;
          user_id: string;
          design: "sunset" | "big-s" | "built-rated-ranked" | "wordmark" | "cow";
          size: "S" | "M" | "L" | "XL" | "2XL" | "3XL";
          variant_id: number;
          status: "awaiting_payment" | "paid" | "sent_to_printer" | "failed" | "canceled";
          amount_cents: number;
          stripe_session_id: string | null;
          printer_order_id: string | null;
          error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          design: "sunset" | "big-s" | "built-rated-ranked" | "wordmark" | "cow";
          size: "S" | "M" | "L" | "XL" | "2XL" | "3XL";
          variant_id: number;
          status?: "awaiting_payment" | "paid" | "sent_to_printer" | "failed" | "canceled";
          amount_cents: number;
          stripe_session_id?: string | null;
          printer_order_id?: string | null;
          error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["tee_orders"]["Insert"]>;
        Relationships: never[];
      };
      store_items_owned: {
        Row: {
          id: string;
          user_id: string;
          item_id: string;
          purchased_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          item_id: string;
          purchased_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["store_items_owned"]["Insert"]>;
        Relationships: never[];
      };
      media: {
        Row: {
          id: string;
          owner_id: string;
          storage_path: string;
          kind: "image" | "video";
          width: number | null;
          height: number | null;
          duration_ms: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          storage_path: string;
          kind: "image" | "video";
          width?: number | null;
          height?: number | null;
          duration_ms?: number | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["media"]["Insert"]>;
        Relationships: never[];
      };
      vehicles: {
        Row: {
          id: string;
          owner_id: string;
          year: number | null;
          make: string | null;
          model: string | null;
          trim: string | null;
          engine: string | null;
          drivetrain: string | null;
          color: string | null;
          mileage: number | null;
          nickname: string | null;
          description: string | null;
          hero_media_id: string | null;
          battle_media_id: string | null;
          category: string;
          ownership_verification_status: "none" | "pending" | "approved" | "rejected";
          ownership_verification_media_id: string | null;
          ownership_rejection_reason: string | null;
          equipped_backdrop: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          year?: number | null;
          make?: string | null;
          model?: string | null;
          trim?: string | null;
          engine?: string | null;
          drivetrain?: string | null;
          color?: string | null;
          mileage?: number | null;
          nickname?: string | null;
          description?: string | null;
          hero_media_id?: string | null;
          battle_media_id?: string | null;
          category?: string;
          ownership_verification_status?: "none" | "pending" | "approved" | "rejected";
          ownership_verification_media_id?: string | null;
          ownership_rejection_reason?: string | null;
          equipped_backdrop?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["vehicles"]["Insert"]>;
        Relationships: never[];
      };
      vehicle_media: {
        Row: {
          id: string;
          vehicle_id: string;
          media_id: string;
          position: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          media_id: string;
          position?: number;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["vehicle_media"]["Insert"]
        >;
        Relationships: never[];
      };
      builds: {
        Row: {
          id: string;
          vehicle_id: string;
          status: "active" | "draft" | "archived";
          title: string | null;
          budget_cents: number | null;
          copied_from_build_id: string | null;
          ai_rating_score: number | null;
          ai_rating_summary: string | null;
          ai_rating_strengths: string | null;
          ai_rating_limiting_factors: string | null;
          ai_rating_subscores: Json | null;
          ai_rating_rated_at: string | null;
          ai_rating_last_attempt_at: string | null;
          ai_rating_input_hash: string | null;
          ai_rating_pending_score: number | null;
          ai_rating_pending_strengths: string | null;
          ai_rating_pending_limiting_factors: string | null;
          ai_rating_pending_subscores: Json | null;
          ai_rating_pending_is_mock: boolean | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          status?: "active" | "draft" | "archived";
          title?: string | null;
          budget_cents?: number | null;
          copied_from_build_id?: string | null;
          ai_rating_score?: number | null;
          ai_rating_summary?: string | null;
          ai_rating_strengths?: string | null;
          ai_rating_limiting_factors?: string | null;
          ai_rating_subscores?: Json | null;
          ai_rating_rated_at?: string | null;
          ai_rating_last_attempt_at?: string | null;
          ai_rating_input_hash?: string | null;
          ai_rating_pending_score?: number | null;
          ai_rating_pending_strengths?: string | null;
          ai_rating_pending_limiting_factors?: string | null;
          ai_rating_pending_subscores?: Json | null;
          ai_rating_pending_is_mock?: boolean | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["builds"]["Insert"]>;
        Relationships: never[];
      };
      build_rating_history: {
        Row: {
          id: string;
          build_id: string;
          score: number;
          subscores: Json | null;
          strengths: string;
          limiting_factors: string;
          is_mock: boolean;
          rated_at: string;
        };
        Insert: {
          id?: string;
          build_id: string;
          score: number;
          subscores?: Json | null;
          strengths: string;
          limiting_factors: string;
          is_mock?: boolean;
          rated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["build_rating_history"]["Insert"]>;
        Relationships: never[];
      };
      user_achievements: {
        Row: {
          id: string;
          user_id: string;
          achievement_id: string;
          unlocked_at: string;
          claimed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          achievement_id: string;
          unlocked_at?: string;
          claimed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["user_achievements"]["Insert"]>;
        Relationships: never[];
      };
      user_challenge_completions: {
        Row: {
          id: string;
          user_id: string;
          challenge_id: string;
          week_start: string;
          completed_at: string;
          claimed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          challenge_id: string;
          week_start: string;
          completed_at?: string;
          claimed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["user_challenge_completions"]["Insert"]>;
        Relationships: never[];
      };
      peer_ratings: {
        Row: {
          id: string;
          vehicle_id: string;
          rater_id: string;
          stars: number;
          reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          rater_id: string;
          stars: number;
          reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["peer_ratings"]["Insert"]>;
        Relationships: never[];
      };
      parts: {
        Row: {
          id: string;
          brand: string | null;
          product: string | null;
          category: string | null;
          part_number: string | null;
          specs: Json;
          verified: boolean;
          source: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          brand?: string | null;
          product?: string | null;
          category?: string | null;
          part_number?: string | null;
          specs?: Json;
          verified?: boolean;
          source?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["parts"]["Insert"]>;
        Relationships: never[];
      };
      build_parts: {
        Row: {
          id: string;
          build_id: string;
          part_id: string | null;
          raw_name: string;
          category: string | null;
          status: "planned" | "ordered" | "installed";
          price_cents: number | null;
          install_cost_cents: number | null;
          installed_at: string | null;
          notes: string | null;
          media_id: string | null;
          owner_affiliate_url: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          build_id: string;
          part_id?: string | null;
          raw_name: string;
          category?: string | null;
          status?: "planned" | "ordered" | "installed";
          price_cents?: number | null;
          install_cost_cents?: number | null;
          installed_at?: string | null;
          notes?: string | null;
          media_id?: string | null;
          owner_affiliate_url?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["build_parts"]["Insert"]>;
        Relationships: never[];
      };
      posts: {
        Row: {
          id: string;
          author_id: string;
          vehicle_id: string | null;
          build_id: string | null;
          crew_id: string | null;
          sound_id: string | null;
          sound_start_ms: number;
          post_type: "photo" | "video";
          caption: string | null;
          created_at: string;
          announcement_until: string | null;
        };
        Insert: {
          id?: string;
          author_id: string;
          vehicle_id?: string | null;
          build_id?: string | null;
          crew_id?: string | null;
          sound_id?: string | null;
          sound_start_ms?: number;
          post_type?: "photo" | "video";
          caption?: string | null;
          created_at?: string;
          announcement_until?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["posts"]["Insert"]>;
        Relationships: never[];
      };
      sounds: {
        Row: {
          id: string;
          owner_id: string | null;
          title: string;
          artist_name: string | null;
          storage_path: string;
          duration_ms: number;
          source: "original" | "licensed" | "user_upload" | "post_audio";
          license_label: string | null;
          license_url: string | null;
          genre: string | null;
          source_url: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string | null;
          title: string;
          artist_name?: string | null;
          storage_path: string;
          duration_ms: number;
          source?: "original" | "licensed" | "user_upload" | "post_audio";
          license_label?: string | null;
          license_url?: string | null;
          genre?: string | null;
          source_url?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["sounds"]["Insert"]>;
        Relationships: never[];
      };
      post_media: {
        Row: {
          id: string;
          post_id: string;
          media_id: string;
          position: number;
        };
        Insert: {
          id?: string;
          post_id: string;
          media_id: string;
          position?: number;
        };
        Update: Partial<Database["public"]["Tables"]["post_media"]["Insert"]>;
        Relationships: never[];
      };
      post_hotspots: {
        Row: {
          id: string;
          post_id: string;
          media_id: string;
          x: number;
          y: number;
          t_ms: number | null;
          build_part_id: string;
        };
        Insert: {
          id?: string;
          post_id: string;
          media_id: string;
          x: number;
          y: number;
          t_ms?: number | null;
          build_part_id: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["post_hotspots"]["Insert"]
        >;
        Relationships: never[];
      };
      likes: {
        Row: { user_id: string; post_id: string; created_at: string };
        Insert: { user_id: string; post_id: string; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["likes"]["Insert"]>;
        Relationships: never[];
      };
      saves: {
        Row: { user_id: string; post_id: string; created_at: string };
        Insert: { user_id: string; post_id: string; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["saves"]["Insert"]>;
        Relationships: never[];
      };
      share_proofs: {
        Row: {
          id: string;
          user_id: string;
          media_id: string;
          link: string | null;
          status: "pending" | "approved" | "rejected";
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          media_id: string;
          link?: string | null;
          status?: "pending" | "approved" | "rejected";
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["share_proofs"]["Insert"]>;
        Relationships: never[];
      };
      post_views: {
        Row: {
          id: string;
          post_id: string;
          viewer_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          post_id: string;
          viewer_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["post_views"]["Insert"]>;
        Relationships: never[];
      };
      post_view_completions: {
        Row: {
          id: string;
          post_id: string;
          viewer_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          post_id: string;
          viewer_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["post_view_completions"]["Insert"]>;
        Relationships: never[];
      };
      profile_visits: {
        Row: {
          id: string;
          visitor_id: string;
          profile_id: string;
          source_post_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          visitor_id: string;
          profile_id: string;
          source_post_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["profile_visits"]["Insert"]>;
        Relationships: never[];
      };
      vehicle_views: {
        Row: {
          id: string;
          viewer_id: string;
          vehicle_id: string;
          source_post_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          viewer_id: string;
          vehicle_id: string;
          source_post_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["vehicle_views"]["Insert"]>;
        Relationships: never[];
      };
      part_clicks: {
        Row: {
          id: string;
          build_part_id: string;
          clicker_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          build_part_id: string;
          clicker_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["part_clicks"]["Insert"]>;
        Relationships: never[];
      };
      post_shares: {
        Row: {
          id: string;
          post_id: string;
          sharer_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          post_id: string;
          sharer_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["post_shares"]["Insert"]>;
        Relationships: never[];
      };
      comments: {
        Row: {
          id: string;
          post_id: string;
          author_id: string;
          body: string;
          parent_id: string | null;
          created_at: string;
          gif_id: string | null;
          gif_width: number | null;
          gif_height: number | null;
          media_id: string | null;
        };
        Insert: {
          id?: string;
          post_id: string;
          author_id: string;
          body: string;
          parent_id?: string | null;
          created_at?: string;
          gif_id?: string | null;
          gif_width?: number | null;
          gif_height?: number | null;
          media_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["comments"]["Insert"]>;
        Relationships: never[];
      };
      follows: {
        Row: {
          follower_id: string;
          followee_id: string;
          created_at: string;
        };
        Insert: {
          follower_id: string;
          followee_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["follows"]["Insert"]>;
        Relationships: never[];
      };
      crews: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          description: string | null;
          category: "make_model" | "local_area" | "scene" | "club" | "private_group" | "other";
          location_text: string | null;
          visibility: "public" | "private";
          logo_media_id: string | null;
          banner_media_id: string | null;
          equipped_crew_name_color: string | null;
          equipped_crew_banner: string | null;
          equipped_crew_frame: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          description?: string | null;
          category: "make_model" | "local_area" | "scene" | "club" | "private_group" | "other";
          location_text?: string | null;
          visibility?: "public" | "private";
          logo_media_id?: string | null;
          banner_media_id?: string | null;
          equipped_crew_name_color?: string | null;
          equipped_crew_banner?: string | null;
          equipped_crew_frame?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["crews"]["Insert"]>;
        Relationships: never[];
      };
      crew_members: {
        Row: {
          id: string;
          crew_id: string;
          user_id: string;
          role: "member" | "admin" | "leader";
          status: "pending" | "approved";
          created_at: string;
        };
        Insert: {
          id?: string;
          crew_id: string;
          user_id: string;
          role?: "member" | "admin" | "leader";
          status?: "pending" | "approved";
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["crew_members"]["Insert"]>;
        Relationships: never[];
      };
      reports: {
        Row: {
          id: string;
          reporter_id: string;
          target_type: "post" | "comment" | "profile" | "vehicle" | "shop_review" | "daily_submission" | "rating_reason";
          target_id: string;
          reason: string;
          status: "open" | "reviewed" | "dismissed";
          created_at: string;
        };
        Insert: {
          id?: string;
          reporter_id: string;
          target_type: "post" | "comment" | "profile" | "vehicle" | "shop_review" | "daily_submission" | "rating_reason";
          target_id: string;
          reason: string;
          status?: "open" | "reviewed" | "dismissed";
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["reports"]["Insert"]>;
        Relationships: never[];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          kind: string;
          actor_id: string | null;
          target_type: string | null;
          target_id: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          kind: string;
          actor_id?: string | null;
          target_type?: string | null;
          target_id?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["notifications"]["Insert"]
        >;
        Relationships: never[];
      };
      maintenance: {
        Row: {
          id: string;
          vehicle_id: string;
          kind: string;
          performed_at: string;
          mileage: number | null;
          cost_cents: number | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          kind: string;
          performed_at: string;
          mileage?: number | null;
          cost_cents?: number | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["maintenance"]["Insert"]
        >;
        Relationships: never[];
      };
      meetups: {
        Row: {
          id: string;
          host_id: string;
          title: string;
          description: string | null;
          location_name: string;
          lat: number | null;
          lng: number | null;
          starts_at: string;
          created_at: string;
          status: "pending_payment" | "pending_review" | "active" | "rejected";
          tier: "free" | "standard" | "promoted" | "diamond";
          price_cents: number;
          stripe_checkout_session_id: string | null;
          crew_id: string | null;
          repeat: "weekly" | "biweekly" | "monthly" | null;
          timezone: string | null;
          source_url: string | null;
          shared_by_member: boolean;
          external_source: "ticketmaster" | null;
          external_id: string | null;
        };
        Insert: {
          id?: string;
          host_id: string;
          title: string;
          description?: string | null;
          location_name: string;
          lat?: number | null;
          lng?: number | null;
          starts_at: string;
          created_at?: string;
          status?: "pending_payment" | "pending_review" | "active" | "rejected";
          tier?: "free" | "standard" | "promoted" | "diamond";
          price_cents?: number;
          stripe_checkout_session_id?: string | null;
          crew_id?: string | null;
          repeat?: "weekly" | "biweekly" | "monthly" | null;
          timezone?: string | null;
          source_url?: string | null;
          shared_by_member?: boolean;
          external_source?: "ticketmaster" | null;
          external_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["meetups"]["Insert"]>;
        Relationships: never[];
      };
      meetup_media: {
        Row: {
          id: string;
          meetup_id: string;
          media_id: string;
          position: number;
        };
        Insert: {
          id?: string;
          meetup_id: string;
          media_id: string;
          position?: number;
        };
        Update: Partial<Database["public"]["Tables"]["meetup_media"]["Insert"]>;
        Relationships: never[];
      };
      meetup_views: {
        Row: {
          id: string;
          meetup_id: string;
          viewer_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          meetup_id: string;
          viewer_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["meetup_views"]["Insert"]>;
        Relationships: never[];
      };
      meetup_attendees: {
        Row: {
          meetup_id: string;
          user_id: string;
          vehicle_id: string | null;
          created_at: string;
        };
        Insert: {
          meetup_id: string;
          user_id: string;
          vehicle_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["meetup_attendees"]["Insert"]>;
        Relationships: never[];
      };
      events: {
        Row: {
          id: string;
          user_id: string | null;
          name: string;
          props: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          name: string;
          props?: Json;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["events"]["Insert"]>;
        Relationships: never[];
      };
      device_push_tokens: {
        Row: {
          id: string;
          user_id: string;
          token: string;
          platform: "ios";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          token: string;
          platform?: "ios";
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["device_push_tokens"]["Insert"]>;
        Relationships: never[];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["push_subscriptions"]["Insert"]>;
        Relationships: never[];
      };
      signup_attempts: {
        Row: { id: string; ip: string; created_at: string };
        Insert: { id?: string; ip: string; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["signup_attempts"]["Insert"]>;
        Relationships: never[];
      };
      marketplace_search_attempts: {
        Row: { id: string; ip: string; created_at: string };
        Insert: { id?: string; ip: string; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["marketplace_search_attempts"]["Insert"]>;
        Relationships: never[];
      };
      quick_rate_attempts: {
        Row: { id: string; ip_hash: string; created_at: string };
        Insert: { id?: string; ip_hash: string; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["quick_rate_attempts"]["Insert"]>;
        Relationships: never[];
      };
      shops_search_attempts: {
        Row: { id: string; ip: string; created_at: string };
        Insert: { id?: string; ip: string; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["shops_search_attempts"]["Insert"]>;
        Relationships: never[];
      };
      shop_promotions: {
        Row: {
          id: string;
          promoter_id: string;
          place_id: string;
          place_name: string;
          price_cents: number;
          tier: "standard" | "featured" | "diamond";
          status: "pending_payment" | "active";
          category: string | null;
          stripe_checkout_session_id: string | null;
          starts_at: string | null;
          ends_at: string | null;
          picture_media_id: string | null;
          /** 0100 — the admin who granted this promotion for free; null for a paid one. */
          comped_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          promoter_id: string;
          place_id: string;
          place_name: string;
          price_cents: number;
          tier?: "standard" | "featured" | "diamond";
          status?: "pending_payment" | "active";
          category?: string | null;
          stripe_checkout_session_id?: string | null;
          starts_at?: string | null;
          ends_at?: string | null;
          picture_media_id?: string | null;
          comped_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["shop_promotions"]["Insert"]>;
        Relationships: never[];
      };
      notification_preferences: {
        Row: {
          user_id: string;
          likes: boolean;
          comments: boolean;
          follows: boolean;
          messages: boolean;
          crews: boolean;
          updates: boolean;
          ratings: boolean;
          leaderboard: boolean;
          challenges: boolean;
          meets: boolean;
          /** 0106 — Sorza Daily switches, quiet hours and time zone. */
          daily_challenge: boolean;
          daily_results: boolean;
          daily_votes: boolean;
          rate_ride: boolean;
          quiet_hours: boolean;
          quiet_start: number;
          quiet_end: number;
          time_zone: string | null;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          likes?: boolean;
          comments?: boolean;
          follows?: boolean;
          messages?: boolean;
          crews?: boolean;
          updates?: boolean;
          ratings?: boolean;
          leaderboard?: boolean;
          challenges?: boolean;
          meets?: boolean;
          daily_challenge?: boolean;
          daily_results?: boolean;
          daily_votes?: boolean;
          rate_ride?: boolean;
          quiet_hours?: boolean;
          quiet_start?: number;
          quiet_end?: number;
          time_zone?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["notification_preferences"]["Insert"]>;
        Relationships: never[];
      };
      tutorial_progress: {
        Row: {
          user_id: string;
          step: number;
          completed_at: string | null;
          outcome: "finished" | "skipped" | null;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          step?: number;
          completed_at?: string | null;
          outcome?: "finished" | "skipped" | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["tutorial_progress"]["Insert"]>;
        Relationships: never[];
      };
      shop_pictures: {
        Row: {
          place_id: string;
          owner_id: string;
          media_id: string;
          created_at: string;
        };
        Insert: {
          place_id: string;
          owner_id: string;
          media_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["shop_pictures"]["Insert"]>;
        Relationships: never[];
      };
      business_profiles: {
        Row: {
          id: string;
          owner_id: string;
          place_id: string;
          place_name: string;
          place_address: string | null;
          description: string | null;
          logo_media_id: string | null;
          verification_status: "none" | "pending" | "approved" | "rejected";
          verification_media_id: string | null;
          /** 0101 listing details — absent until that migration is applied. */
          cover_media_id: string | null;
          tagline: string | null;
          services: string[];
          hours: Json | null;
          phone: string | null;
          website_url: string | null;
          instagram: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          place_id: string;
          place_name: string;
          place_address?: string | null;
          description?: string | null;
          logo_media_id?: string | null;
          verification_status?: "none" | "pending" | "approved" | "rejected";
          verification_media_id?: string | null;
          cover_media_id?: string | null;
          tagline?: string | null;
          services?: string[];
          hours?: Json | null;
          phone?: string | null;
          website_url?: string | null;
          instagram?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["business_profiles"]["Insert"]>;
        Relationships: never[];
      };
      daily_challenges: {
        Row: {
          id: string;
          challenge_date: string;
          title: string;
          description: string;
          icon: "engine" | "wheel" | "steering" | "seat" | "gauge" | "wrench" | "star" | "flag";
          cover_media_id: string | null;
          starts_at: string;
          ends_at: string;
          created_by: string | null;
          /** 0104 — set once the server has settled the results. */
          results_finalized_at: string | null;
          /** 0109 — a sponsored day, and/or a prize for the winner. */
          sponsor_name: string | null;
          sponsor_url: string | null;
          sponsor_logo_media_id: string | null;
          prize: string | null;
          /** 0128 — points for first place; null is the usual amount. */
          winner_points: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          challenge_date: string;
          title: string;
          description: string;
          icon?: "engine" | "wheel" | "steering" | "seat" | "gauge" | "wrench" | "star" | "flag";
          cover_media_id?: string | null;
          starts_at: string;
          ends_at: string;
          created_by?: string | null;
          results_finalized_at?: string | null;
          sponsor_name?: string | null;
          sponsor_url?: string | null;
          sponsor_logo_media_id?: string | null;
          prize?: string | null;
          winner_points?: number | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["daily_challenges"]["Insert"]>;
        Relationships: never[];
      };
      daily_submissions: {
        Row: {
          id: string;
          challenge_id: string;
          user_id: string;
          vehicle_id: string | null;
          media_id: string;
          caption: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          challenge_id: string;
          user_id: string;
          vehicle_id?: string | null;
          media_id: string;
          caption?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["daily_submissions"]["Insert"]>;
        Relationships: never[];
      };
      daily_votes: {
        Row: {
          challenge_id: string;
          voter_id: string;
          submission_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          challenge_id: string;
          voter_id: string;
          submission_id: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["daily_votes"]["Insert"]>;
        Relationships: never[];
      };
      daily_placements: {
        Row: {
          challenge_id: string;
          submission_id: string;
          user_id: string;
          place: number;
          votes: number;
          created_at: string;
        };
        Insert: {
          challenge_id: string;
          submission_id: string;
          user_id: string;
          place: number;
          votes: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["daily_placements"]["Insert"]>;
        Relationships: never[];
      };
      rate_ride_rounds: {
        Row: {
          user_id: string;
          round_date: string;
          vehicle_ids: string[];
          created_at: string;
        };
        Insert: {
          user_id: string;
          round_date: string;
          vehicle_ids: string[];
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["rate_ride_rounds"]["Insert"]>;
        Relationships: never[];
      };
      daily_activity: {
        Row: {
          user_id: string;
          activity_date: string;
          kind: "entered" | "voted" | "rated_rides" | "placed" | "opened";
          created_at: string;
        };
        Insert: {
          user_id: string;
          activity_date: string;
          kind: "entered" | "voted" | "rated_rides" | "placed" | "opened";
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["daily_activity"]["Insert"]>;
        Relationships: never[];
      };
      daily_push_log: {
        Row: {
          user_id: string;
          day: string;
          kind: "morning" | "evening" | "vote" | "rank" | "add_car" | "rate_car" | "drop" | "battle" | "announce" | "slipping";
          slot: number;
          sent_at: string;
        };
        Insert: {
          user_id: string;
          day: string;
          kind: "morning" | "evening" | "vote" | "rank" | "add_car" | "rate_car" | "drop" | "battle" | "announce" | "slipping";
          slot?: number;
          sent_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["daily_push_log"]["Insert"]>;
        Relationships: never[];
      };
      shop_reviews: {
        Row: {
          id: string;
          place_id: string;
          author_id: string;
          vehicle_id: string | null;
          rating: number;
          service: string | null;
          body: string | null;
          owner_reply: string | null;
          owner_replied_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          place_id: string;
          author_id: string;
          vehicle_id?: string | null;
          rating: number;
          service?: string | null;
          body?: string | null;
          owner_reply?: string | null;
          owner_replied_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["shop_reviews"]["Insert"]>;
        Relationships: never[];
      };
      business_profile_media: {
        Row: {
          id: string;
          business_profile_id: string;
          media_id: string;
          position: number;
        };
        Insert: {
          id?: string;
          business_profile_id: string;
          media_id: string;
          position?: number;
        };
        Update: Partial<Database["public"]["Tables"]["business_profile_media"]["Insert"]>;
        Relationships: never[];
      };
      shop_promotion_events: {
        Row: {
          id: string;
          place_id: string;
          kind: "impression" | "click" | "profile_visit" | "inquiry" | "website_click";
          viewer_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          place_id: string;
          kind: "impression" | "click" | "profile_visit" | "inquiry" | "website_click";
          viewer_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["shop_promotion_events"]["Insert"]>;
        Relationships: never[];
      };
      places_search_cache: {
        Row: { cache_key: string; response: Json; created_at: string };
        Insert: { cache_key: string; response: Json; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["places_search_cache"]["Insert"]>;
        Relationships: never[];
      };
      ai_identify_attempts: {
        Row: { id: string; user_id: string; created_at: string };
        Insert: { id?: string; user_id: string; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["ai_identify_attempts"]["Insert"]>;
        Relationships: never[];
      };
      blocks: {
        Row: { blocker_id: string; blocked_id: string; created_at: string };
        Insert: {
          blocker_id: string;
          blocked_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["blocks"]["Insert"]>;
        Relationships: never[];
      };
      conversations: {
        Row: {
          id: string;
          user_a_id: string;
          user_b_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_a_id: string;
          user_b_id: string;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["conversations"]["Insert"]
        >;
        Relationships: never[];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_id: string;
          body: string;
          created_at: string;
          read_at: string | null;
          gif_id: string | null;
          gif_width: number | null;
          gif_height: number | null;
          /** 0149 — a photo or voice note, in the private dm-media bucket. */
          attachment_kind: "image" | "audio" | null;
          attachment_path: string | null;
          attachment_width: number | null;
          attachment_height: number | null;
          attachment_duration_ms: number | null;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          sender_id: string;
          body: string;
          created_at?: string;
          read_at?: string | null;
          gif_id?: string | null;
          gif_width?: number | null;
          gif_height?: number | null;
          attachment_kind?: "image" | "audio" | null;
          attachment_path?: string | null;
          attachment_width?: number | null;
          attachment_height?: number | null;
          attachment_duration_ms?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["messages"]["Insert"]>;
        Relationships: never[];
      };
      ad_campaigns: {
        Row: {
          id: string;
          advertiser_id: string;
          headline: string;
          caption: string | null;
          media_id: string;
          destination_url: string;
          tier: "starter" | "standard" | "featured";
          price_cents: number;
          duration_days: number;
          status: "pending_payment" | "pending_review" | "active" | "rejected" | "ended";
          stripe_checkout_session_id: string | null;
          starts_at: string | null;
          ends_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          advertiser_id: string;
          headline: string;
          caption?: string | null;
          media_id: string;
          destination_url: string;
          tier: "starter" | "standard" | "featured";
          price_cents: number;
          duration_days: number;
          status?: "pending_payment" | "pending_review" | "active" | "rejected" | "ended";
          stripe_checkout_session_id?: string | null;
          starts_at?: string | null;
          ends_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["ad_campaigns"]["Insert"]>;
        Relationships: never[];
      };
      ad_events: {
        Row: {
          id: string;
          campaign_id: string;
          kind: "impression" | "click";
          viewer_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          campaign_id: string;
          kind: "impression" | "click";
          viewer_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["ad_events"]["Insert"]>;
        Relationships: never[];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          target_type: string | null;
          target_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          action: string;
          target_type?: string | null;
          target_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["audit_logs"]["Insert"]>;
        Relationships: never[];
      };
      build_battles: {
        Row: {
          id: string;
          battle_date: string;
          starts_at: string;
          ends_at: string;
          vehicle_a_id: string;
          vehicle_b_id: string;
          score_a: number;
          score_b: number;
          /** Which of the day's battles (0, 1, 2); 0145. */
          slot: number;
          settled_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          battle_date: string;
          slot?: number;
          starts_at: string;
          ends_at: string;
          vehicle_a_id: string;
          vehicle_b_id: string;
          score_a: number;
          score_b: number;
          settled_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["build_battles"]["Insert"]>;
        Relationships: never[];
      };
      build_battle_votes: {
        Row: {
          battle_id: string;
          voter_id: string;
          vehicle_id: string;
          created_at: string;
        };
        Insert: {
          battle_id: string;
          voter_id: string;
          vehicle_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["build_battle_votes"]["Insert"]>;
        Relationships: never[];
      };
      streak_chests: {
        Row: {
          user_id: string;
          chest_date: string;
          tier: "common" | "uncommon" | "rare" | "epic" | "legendary";
          points: number;
          item_id: string | null;
          opened_at: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          chest_date: string;
          tier: "common" | "uncommon" | "rare" | "epic" | "legendary";
          points?: number;
          item_id?: string | null;
          opened_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["streak_chests"]["Insert"]>;
        Relationships: never[];
      };
      streak_repairs: {
        Row: {
          user_id: string;
          repaired_date: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          repaired_date: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["streak_repairs"]["Insert"]>;
        Relationships: never[];
      };
      build_battle_priority: {
        Row: {
          id: string;
          vehicle_id: string;
          user_id: string;
          points: number;
          battle_id: string | null;
          refunded_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          user_id: string;
          points: number;
          battle_id?: string | null;
          refunded_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["build_battle_priority"]["Insert"]>;
        Relationships: never[];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
}

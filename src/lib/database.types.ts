
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type StudentAgenda = {
  user_id: string
  id: string
  title: string
  kind: string
  priority: number
  due_at: string
  completed: boolean
  course_id: string | null
}

type ProfileIdentity = {
  user_id: string
  username: string | null
  avatar: string
  background: string
  discoverable: boolean
  accept_invites: boolean
}

export type Database = {

  "public": {
          Tables: {
            student_agenda: {
              Row: StudentAgenda
              Insert: Omit<StudentAgenda, 'id' | 'completed' | 'course_id'> & {
                id?: string
                completed?: boolean
                course_id?: string | null
              }
              Update: Partial<StudentAgenda>
              Relationships: []
            }

            student_grade_sheets: {
              Row: { user_id: string; sheet: Json }
              Insert: { user_id: string; sheet: Json }
              Update: { user_id?: string; sheet?: Json }
              Relationships: []
            }
            student_focus_sessions: {
              Row: { user_id: string; id: string; course_id: string | null; agenda_id: string | null; completed_at: string; duration_seconds: number }
              Insert: { user_id: string; id: string; course_id?: string | null; agenda_id?: string | null; completed_at: string; duration_seconds: number }
              Update: never
              Relationships: []
            }

            "academic_years": {
                  Row: {
                    "id": number,"name_ar": string,"name_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": number,"name_ar": string,"name_en": string
                  }
                  Update: {
                    "id"?: number,"name_ar"?: string,"name_en"?: string
                  }
                  Relationships: [

                  ]
                },"attempt_answers": {
                  Row: {
                    "answered_at": string,"attempt_id": string,"is_correct": boolean | null,"question_id": string,"selected_option_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "answered_at"?: string,"attempt_id": string,"is_correct"?: boolean | null,"question_id": string,"selected_option_id"?: string | null
                  }
                  Update: {
                    "answered_at"?: string,"attempt_id"?: string,"is_correct"?: boolean | null,"question_id"?: string,"selected_option_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "attempt_answers_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "quiz_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attempt_answers_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attempt_answers_selected_option_id_fkey"
      columns: ["selected_option_id"]
isOneToOne: false
      referencedRelation: "question_options"
      referencedColumns: ["id"]
    }
                  ]
                },"chapters": {
                  Row: {
                    "course_id": string,"created_at": string,"id": string,"is_published": boolean,"sort_order": number,"title_ar": string,"title_en": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"id"?: string,"is_published"?: boolean,"sort_order"?: number,"title_ar": string,"title_en": string,"updated_at"?: string
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"id"?: string,"is_published"?: boolean,"sort_order"?: number,"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chapters_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "code": string,"color": string,"created_at": string,"created_by": string | null,"description_ar": string,"description_en": string,"id": string,"is_demo": boolean,"is_published": boolean,"semester": number,"title_ar": string,"title_en": string,"updated_at": string,"year_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"color"?: string,"created_at"?: string,"created_by"?: string | null,"description_ar"?: string,"description_en"?: string,"id"?: string,"is_demo"?: boolean,"is_published"?: boolean,"semester": number,"title_ar": string,"title_en": string,"updated_at"?: string,"year_id": number
                  }
                  Update: {
                    "code"?: string,"color"?: string,"created_at"?: string,"created_by"?: string | null,"description_ar"?: string,"description_en"?: string,"id"?: string,"is_demo"?: boolean,"is_published"?: boolean,"semester"?: number,"title_ar"?: string,"title_en"?: string,"updated_at"?: string,"year_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "courses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_year_id_fkey"
      columns: ["year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    }
                  ]
                },
                "profile_identity": {
                  Row: ProfileIdentity
                  Insert: Partial<ProfileIdentity>
                  Update: Partial<ProfileIdentity>
                  Relationships: [{
                    foreignKeyName: "profile_identity_user_id_fkey"
                    columns: ["user_id"]
                    isOneToOne: true
                    referencedRelation: "profiles"
                    referencedColumns: ["id"]
                  }]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string | null,"id": string,"preferred_locale": string,"role": Database["public"]['Enums']["user_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"preferred_locale"?: string,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"preferred_locale"?: string,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"question_bookmarks": {
                  Row: {
                    "created_at": string,"question_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"question_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"question_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "question_bookmarks_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "question_bookmarks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"question_options": {
                  Row: {
                    "id": string,"is_correct": boolean,"label": string,"question_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"is_correct"?: boolean,"label": string,"question_id": string,"sort_order"?: number
                  }
                  Update: {
                    "id"?: string,"is_correct"?: boolean,"label"?: string,"question_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "question_options_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    }
                  ]
                },"questions": {
                  Row: {
                    "created_at": string,"explanation": string,"id": string,"image_path": string | null,"points": number,"prompt": string,"quiz_id": string,"sort_order": number,"type": Database["public"]['Enums']["question_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"explanation"?: string,"id"?: string,"image_path"?: string | null,"points"?: number,"prompt": string,"quiz_id": string,"sort_order"?: number,"type": Database["public"]['Enums']["question_type"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"explanation"?: string,"id"?: string,"image_path"?: string | null,"points"?: number,"prompt"?: string,"quiz_id"?: string,"sort_order"?: number,"type"?: Database["public"]['Enums']["question_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "questions_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "quizzes"
      referencedColumns: ["id"]
    }
                  ]
                },"quiz_attempts": {
                  Row: {
                    "correct_count": number | null,"deadline_at": string | null,"id": string,"max_score": number | null,"mode": Database["public"]['Enums']["attempt_mode"],"question_count": number | null,"question_ids": (string)[],"quiz_id": string,"score": number | null,"started_at": string,"status": Database["public"]['Enums']["attempt_status"],"submitted_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "correct_count"?: number | null,"deadline_at"?: string | null,"id"?: string,"max_score"?: number | null,"mode": Database["public"]['Enums']["attempt_mode"],"question_count"?: never,"question_ids": (string)[],"quiz_id": string,"score"?: number | null,"started_at"?: string,"status"?: Database["public"]['Enums']["attempt_status"],"submitted_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "correct_count"?: number | null,"deadline_at"?: string | null,"id"?: string,"max_score"?: number | null,"mode"?: Database["public"]['Enums']["attempt_mode"],"question_count"?: never,"question_ids"?: (string)[],"quiz_id"?: string,"score"?: number | null,"started_at"?: string,"status"?: Database["public"]['Enums']["attempt_status"],"submitted_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_attempts_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "quizzes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"quizzes": {
                  Row: {
                    "allow_practice": boolean,"chapter_id": string | null,"course_id": string,"created_at": string,"created_by": string | null,"description": string,"id": string,"is_published": boolean,"questions_per_attempt": number | null,"shuffle_options": boolean,"shuffle_questions": boolean,"time_limit_seconds": number | null,"title_ar": string,"title_en": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_practice"?: boolean,"chapter_id"?: string | null,"course_id": string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"id"?: string,"is_published"?: boolean,"questions_per_attempt"?: number | null,"shuffle_options"?: boolean,"shuffle_questions"?: boolean,"time_limit_seconds"?: number | null,"title_ar": string,"title_en": string,"updated_at"?: string
                  }
                  Update: {
                    "allow_practice"?: boolean,"chapter_id"?: string | null,"course_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"id"?: string,"is_published"?: boolean,"questions_per_attempt"?: number | null,"shuffle_options"?: boolean,"shuffle_questions"?: boolean,"time_limit_seconds"?: number | null,"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quizzes_chapter_id_fkey"
      columns: ["chapter_id"]
isOneToOne: false
      referencedRelation: "chapters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quizzes_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quizzes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"resource_bookmarks": {
                  Row: {
                    "created_at": string,"resource_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"resource_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"resource_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resource_bookmarks_resource_id_fkey"
      columns: ["resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resource_bookmarks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"resource_progress": {
                  Row: {
                    "completed_at": string,"resource_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string,"resource_id": string,"user_id": string
                  }
                  Update: {
                    "completed_at"?: string,"resource_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resource_progress_resource_id_fkey"
      columns: ["resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resource_progress_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"resources": {
                  Row: {
                    "chapter_id": string | null,"course_id": string,"created_at": string,"created_by": string | null,"description": string,"exam_year": number | null,"external_url": string | null,"file_name": string | null,"file_path": string | null,"file_size": number | null,"id": string,"is_published": boolean,"kind": Database["public"]['Enums']["resource_kind"],"mime_type": string | null,"sort_order": number,"title_ar": string,"title_en": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "chapter_id"?: string | null,"course_id": string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"exam_year"?: number | null,"external_url"?: string | null,"file_name"?: string | null,"file_path"?: string | null,"file_size"?: number | null,"id"?: string,"is_published"?: boolean,"kind"?: Database["public"]['Enums']["resource_kind"],"mime_type"?: string | null,"sort_order"?: number,"title_ar": string,"title_en": string,"updated_at"?: string
                  }
                  Update: {
                    "chapter_id"?: string | null,"course_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"exam_year"?: number | null,"external_url"?: string | null,"file_name"?: string | null,"file_path"?: string | null,"file_size"?: number | null,"id"?: string,"is_published"?: boolean,"kind"?: Database["public"]['Enums']["resource_kind"],"mime_type"?: string | null,"sort_order"?: number,"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resources_chapter_id_fkey"
      columns: ["chapter_id"]
isOneToOne: false
      referencedRelation: "chapters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            save_profile_identity: {
              Args: {
                p_name: string
                p_locale: string
                p_username: string
                p_avatar: string
                p_background: string
                p_discoverable: boolean
                p_accept_invites: boolean
              }
              Returns: Database["public"]["Tables"]["profiles"]["Row"]
            },
            "_attempt_payload":
{ Args: { "p_attempt_id": string }; Returns: Json
                           },
"_finalize_attempt":
{ Args: { "p_attempt_id": string }; Returns: Json
                           },
"_own_attempt":
{ Args: { "p_attempt_id": string,"p_lock"?: boolean }; Returns: {
              "correct_count": number | null,
"deadline_at": string | null,
"id": string,
"max_score": number | null,
"mode": Database["public"]['Enums']["attempt_mode"],
"question_count": number | null,
"question_ids": (string)[],
"quiz_id": string,
"score": number | null,
"started_at": string,
"status": Database["public"]['Enums']["attempt_status"],
"submitted_at": string | null,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "quiz_attempts"
        isOneToOne: true
        isSetofReturn: false
      } },
"_save_question":
{ Args: { "p_q": Json,"p_quiz_id": string }; Returns: string
                           },
"admin_duplicate_quiz":
{ Args: { "p_quiz_id": string }; Returns: string
                           },
"admin_move_item":
{ Args: { "p_direction": number,"p_id": string,"p_table": string }; Returns: undefined
                           },
"admin_quiz_question_stats":
{ Args: { "p_quiz_id": string }; Returns: {
              "attempt_count": number,"percent_correct": number,"question_id": string
            }[]
                           },
"admin_save_question":
{ Args: { "p_question": Json,"p_quiz_id": string }; Returns: string
                           },
"admin_save_question_media":
{ Args: { "p_image_path"?: string,"p_question": Json,"p_quiz_id": string }; Returns: string
                           },
"answer_question":
{ Args: { "p_attempt_id": string,"p_option_id": string,"p_question_id": string }; Returns: Json
                           },
"can_read_course_file":
{ Args: { "p_object_name": string }; Returns: boolean
                           },
"can_read_question_media":
{ Args: { "p_path": string }; Returns: boolean
                           },
"chapter_is_public":
{ Args: { "p_chapter_id": string }; Returns: boolean
                           },
"course_is_public":
{ Args: { "p_course_id": string }; Returns: boolean
                           },
"exam_grace":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"get_attempt":
{ Args: { "p_attempt_id": string }; Returns: Json
                           },
"get_attempt_question_media":
{ Args: { "p_attempt_id": string,"p_question_id"?: string }; Returns: {
              "question_id": string,"signed_url": string
            }[]
                           },
"get_attempt_review":
{ Args: { "p_attempt_id": string }; Returns: Json
                           },
"get_bookmarked_questions":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_incorrect_answers":
{ Args: { "p_limit"?: number }; Returns: Json
                           },
"get_my_progress":
{ Args: Record<PropertyKey, never>; Returns: {
              "course_id": string,"done": number,"total": number
            }[]
                           },
"import_questions":
{ Args: { "p_questions": Json,"p_quiz_id": string }; Returns: number
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"maintain_quiz_attempts":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"question_is_available":
{ Args: { "p_question_id": string }; Returns: boolean
                           },
"quiz_is_available":
{ Args: { "p_quiz_id": string }; Returns: boolean
                           },
"quiz_question_counts":
{ Args: { "p_quiz_ids": (string)[] }; Returns: {
              "question_count": number,"quiz_id": string
            }[]
                           },
"set_user_role":
{ Args: { "p_role": Database["public"]['Enums']["user_role"],"p_user_id": string }; Returns: undefined
                           },
"start_mistakes_practice":
{ Args: { "p_quiz_id": string }; Returns: Json
                           },
"start_quiz_attempt":
{ Args: { "p_mode": Database["public"]['Enums']["attempt_mode"],"p_quiz_id": string }; Returns: Json
                           },
"submit_quiz_attempt":
{ Args: { "p_attempt_id": string }; Returns: Json
                           }
          }
          Enums: {
            "attempt_mode": "practice"|"exam","attempt_status": "in_progress"|"submitted"|"expired","question_type": "mcq"|"true_false","resource_kind": "lecture"|"summary"|"previous_exam"|"other","user_role": "student"|"admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "attempt_mode": ["practice", "exam"],"attempt_status": ["in_progress", "submitted", "expired"],"question_type": ["mcq", "true_false"],"resource_kind": ["lecture", "summary", "previous_exam", "other"],"user_role": ["student", "admin"]
          }
        }
} as const

export type UserPreferences = {
  theme: 'dark' | 'light' | 'system'
  daily_goal_minutes: number
  notifications_enabled: boolean
}

export type User = {
  id: string
  email: string
  display_name: string
  created_at: string
  preferences: UserPreferences
}

export type TrackStatus = 'active' | 'paused' | 'completed' | 'archived'

export type TrackConfig = {
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  focus_areas: string[]
  custom_instructions?: string
  news_sources?: string[]
}

export type LearningTrack = {
  id: string
  user_id: string
  title: string
  description: string
  icon: string
  status: TrackStatus
  created_at: string
  config: TrackConfig
  topic_count?: number
  mastered_count?: number
  progress_pct?: number
}

export type Topic = {
  id: string
  track_id: string
  title: string
  description: string
  order_index: number
  parent_topic_id: string | null
  content_count?: number
  mastered_count?: number
}

export type ContentType = 'flashcard' | 'explainer' | 'quiz' | 'article_summary' | 'exercise'

export type FlashcardContent = {
  front: string
  back: string
  hint?: string
}

export type ExplainerContent = {
  title: string
  key_takeaway: string
  body: string
  in_practice: string
  test_yourself: string
}

export type QuizOption = {
  text: string
  is_correct: boolean
  explanation: string
}

export type QuizContent = {
  question: string
  type: 'multiple_choice' | 'true_false' | 'short_answer'
  options: QuizOption[]
  explanation: string
}

export type ContentItemContent = FlashcardContent | ExplainerContent | QuizContent

export type ContentItem = {
  id: string
  topic_id: string
  type: ContentType
  content: ContentItemContent
  difficulty: number
  source_url: string | null
  created_at: string
  is_ai_generated: boolean
  topic?: Topic
  track?: LearningTrack
}

export type ProgressStatus = 'unseen' | 'seen' | 'attempted' | 'mastered'

export type UserProgress = {
  id: string
  user_id: string
  content_item_id: string
  status: ProgressStatus
  correct_count: number
  attempt_count: number
  last_seen_at: string
  next_review_at: string
  ease_factor: number
  interval_days: number
}

export type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
  timestamp: string
}

export type ChatSession = {
  id: string
  user_id: string
  track_id: string | null
  topic_id: string | null
  messages: ChatMessage[]
  created_at: string
}

export type ScrapedArticle = {
  id: string
  url: string
  title: string
  source: string
  content: string
  summary: string
  relevant_tracks: string[]
  scraped_at: string
  published_at: string
  is_processed: boolean
}

export type DailyActivity = {
  id: string
  user_id: string
  date: string
  items_completed: number
  time_spent_seconds: number
  tracks_touched: string[]
  streak_count: number
}

export type QueueItem = ContentItem & {
  progress?: UserProgress
  priority_score: number
}

export type SmartQueue = {
  items: QueueItem[]
  generated_at: string
}

export type UserStats = {
  streak_count: number
  items_today: number
  total_mastered: number
  active_tracks: number
  review_due_count: number
  review_due_tomorrow: number
  weekly_items: number
  weekly_minutes: number
  tracks: Array<{
    id: string
    title: string
    icon: string
    progress_pct: number
    mastered: number
    total: number
  }>
}

export type GenerateRequest = {
  track_id: string
  topic_id: string
  topic_title: string
  track_title: string
  track_description: string
  skill_level: string
  completed_topics: string[]
  custom_instructions?: string
}

export type CurriculumTopic = {
  title: string
  description: string
  order_index: number
}

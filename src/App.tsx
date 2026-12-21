import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { AppShell } from './components/layout/AppShell'
import { RequireAdmin, RequireAuth } from './components/layout/Guards'
import { LanguageToggle, ThemeToggle } from './components/layout/Toggles'
import { Card, Icon, LoadingState } from './components/ui'
import { AuthProvider } from './lib/auth'
import { isConfigured } from './lib/env'
import { I18nProvider, useI18n } from './lib/i18n'
import { ThemeProvider } from './lib/theme'
import HomePage from './pages/HomePage'

// Route-level code splitting: students never download admin code, and so on.
const CoursesPage = lazy(() => import('./pages/CoursesPage'))
const CourseDetailPage = lazy(() => import('./pages/CourseDetailPage'))
const SearchPage = lazy(() => import('./pages/SearchPage'))
const QuizIntroPage = lazy(() => import('./pages/QuizIntroPage'))
const QuizPlayerPage = lazy(() => import('./pages/QuizPlayerPage'))
const AttemptReviewPage = lazy(() => import('./pages/AttemptReviewPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const StudyPage = lazy(() => import('./pages/study/StudyPage'))
const BookmarksPage = lazy(() => import('./pages/BookmarksPage'))
const MistakesPage = lazy(() => import('./pages/MistakesPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })))
const SignupPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.SignupPage })))
const ForgotPasswordPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage })))
const LegalPage = lazy(() => import('./pages/LegalPage'))
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminCoursesPage = lazy(() => import('./pages/admin/AdminCoursesPage'))
const AdminCourseEditorPage = lazy(() => import('./pages/admin/AdminCourseEditorPage'))
const AdminQuizzesPage = lazy(() => import('./pages/admin/AdminQuizzesPage'))
const AdminQuizEditorPage = lazy(() => import('./pages/admin/AdminQuizEditorPage'))
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'))

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 10 * 60_000,
        retry: (count, error) => count < 2 && !/permission|JWT|not found/i.test(String((error as Error)?.message)),
        refetchOnWindowFocus: false,
      },
    },
  })
}

const page = (el: ReactNode) => <Suspense fallback={<LoadingState rows={3} />}>{el}</Suspense>
const auth = (el: ReactNode) => page(<RequireAuth>{el}</RequireAuth>)

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="courses" element={page(<CoursesPage />)} />
        <Route path="courses/:courseId" element={page(<CourseDetailPage />)} />
        <Route path="search" element={page(<SearchPage />)} />
        <Route path="quizzes/:quizId" element={page(<QuizIntroPage />)} />
        <Route path="attempts/:attemptId" element={auth(<QuizPlayerPage />)} />
        <Route path="attempts/:attemptId/review" element={auth(<AttemptReviewPage />)} />
        <Route path="profile" element={auth(<ProfilePage />)} />
        <Route path="dashboard" element={auth(<DashboardPage />)} />
        <Route path="study" element={auth(<StudyPage />)} />
        <Route path="bookmarks" element={auth(<BookmarksPage />)} />
        <Route path="mistakes" element={auth(<MistakesPage />)} />
        <Route path="login" element={page(<LoginPage />)} />
        <Route path="signup" element={page(<SignupPage />)} />
        <Route path="forgot-password" element={page(<ForgotPasswordPage />)} />
        <Route path="reset-password" element={page(<ResetPasswordPage />)} />
        <Route path="privacy" element={page(<LegalPage kind="privacy" />)} />
        <Route path="terms" element={page(<LegalPage kind="terms" />)} />
        <Route path="*" element={page(<NotFoundPage />)} />
      </Route>
      <Route element={<AppShell portal="admin" />}>
        <Route path="admin" element={page(<RequireAdmin><AdminLayout /></RequireAdmin>)}>
          <Route index element={page(<AdminOverview />)} />
          <Route path="courses" element={page(<AdminCoursesPage />)} />
          <Route path="courses/:courseId" element={page(<AdminCourseEditorPage />)} />
          <Route path="quizzes" element={page(<AdminQuizzesPage />)} />
          <Route path="quizzes/:quizId" element={page(<AdminQuizEditorPage />)} />
          <Route path="users" element={page(<AdminUsersPage />)} />
        </Route>
      </Route>
    </Routes>
  )
}

/** Shown instead of the app when the Supabase environment variables are missing. */
export function ConfigMissing() {
  const { t } = useI18n()
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-6">
      <div className="flex justify-end gap-1">
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <Card className="space-y-3 p-8">
        <Icon name="alert" className="size-8 text-amber-500" />
        <h1 className="text-xl font-bold">{t('setup.title')}</h1>
        <p className="text-slate-600 dark:text-slate-400">{t('setup.body')}</p>
      </Card>
    </div>
  )
}

export default function App() {
  const queryClient = createQueryClient()
  return (
    <ThemeProvider>
      <I18nProvider>
        {isConfigured ? (
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </AuthProvider>
          </QueryClientProvider>
        ) : (
          <ConfigMissing />
        )}
      </I18nProvider>
    </ThemeProvider>
  )
}

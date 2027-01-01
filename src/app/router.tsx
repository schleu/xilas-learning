import { Suspense, lazy, type ComponentType } from "react";
import { Navigate, createBrowserRouter } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/features/auth/AuthContext";
import { isSupabaseConfigured } from "@/lib/supabase";

function PageFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
      Carregando página...
    </div>
  );
}

function lazyPage<TModule extends Record<string, unknown>, TKey extends keyof TModule>(
  loader: () => Promise<TModule>,
  exportName: TKey,
) {
  const Component = lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as ComponentType };
  });

  return (
    <Suspense fallback={<PageFallback />}>
      <Component />
    </Suspense>
  );
}

const loginPage = lazyPage(() => import("@/features/auth/LoginPage"), "LoginPage");
const dashboardPage = lazyPage(
  () => import("@/features/dashboard/DashboardPage"),
  "DashboardPage",
);
const concursosPage = lazyPage(
  () => import("@/features/concursos/ConcursosPage"),
  "ConcursosPage",
);
const concursoDetailPage = lazyPage(
  () => import("@/features/concursos/ConcursoDetailPage"),
  "ConcursoDetailPage",
);
const concursoFormPage = lazyPage(
  () => import("@/features/concursos/ConcursoFormPage"),
  "ConcursoFormPage",
);
const concursoEstudoPage = lazyPage(
  () => import("@/features/concursos/ConcursoEstudoPage"),
  "ConcursoEstudoPage",
);
const estudoPage = lazyPage(
  () => import("@/features/estudo/EstudoPage"),
  "EstudoPage",
);
const materiaDetailPage = lazyPage(
  () => import("@/features/estudo/MateriaDetailPage"),
  "MateriaDetailPage",
);
const materiaEstudoPage = lazyPage(
  () => import("@/features/estudo/MateriaEstudoPage"),
  "MateriaEstudoPage",
);
const atividadesHubPage = lazyPage(
  () => import("@/features/atividades/AtividadesHubPage"),
  "AtividadesHubPage",
);
const flashcardsPage = lazyPage(
  () => import("@/features/atividades/flashcards/FlashcardsPage"),
  "FlashcardsPage",
);
const flipcardsPage = lazyPage(
  () => import("@/features/atividades/flipcards/FlipcardsPage"),
  "FlipcardsPage",
);
const quizPage = lazyPage(
  () => import("@/features/atividades/quiz/QuizPage"),
  "QuizPage",
);
const quizEscritoPage = lazyPage(
  () => import("@/features/atividades/quiz-escrito/QuizEscritoPage"),
  "QuizEscritoPage",
);
const simuladoPage = lazyPage(
  () => import("@/features/atividades/simulado/SimuladoPage"),
  "SimuladoPage",
);
const rankingPage = lazyPage(
  () => import("@/features/gamificacao/RankingPage"),
  "RankingPage",
);
const configuracoesPage = lazyPage(
  () => import("@/features/configuracoes/ConfiguracoesPage"),
  "ConfiguracoesPage",
);
const perfilPage = lazyPage(
  () => import("@/features/auth/PerfilPage"),
  "PerfilPage",
);

function ProtectedLayout() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Carregando sessão...
      </div>
    );
  }

  if (isSupabaseConfigured && !user) {
    return <Navigate to="/login" replace />;
  }

  return <AppShell />;
}

export const router = createBrowserRouter([
  {
    path: "/login",
    element: loginPage,
  },
  {
    path: "/",
    element: <ProtectedLayout />,
    children: [
      { index: true, element: dashboardPage },
      { path: "concursos", element: concursosPage },
      { path: "concursos/novo", element: concursoFormPage },
      { path: "concursos/:concursoSlug", element: concursoDetailPage },
      { path: "concursos/:concursoSlug/editar", element: concursoFormPage },
      { path: "concursos/:concursoSlug/estudar", element: concursoEstudoPage },
      {
        path: "concursos/:concursoSlug/estudar/:assuntoSlug",
        element: concursoEstudoPage,
      },
      { path: "estudo", element: estudoPage },
      { path: "estudo/:materiaSlug", element: materiaDetailPage },
      { path: "estudo/:materiaSlug/estudar", element: materiaEstudoPage },
      {
        path: "estudo/:materiaSlug/estudar/:assuntoSlug",
        element: materiaEstudoPage,
      },
      { path: "atividades", element: atividadesHubPage },
      { path: "atividades/flashcards", element: flashcardsPage },
      { path: "atividades/flipcards", element: flipcardsPage },
      { path: "atividades/quiz", element: quizPage },
      { path: "atividades/quiz-escrito", element: quizEscritoPage },
      { path: "atividades/simulado", element: simuladoPage },
      { path: "ranking", element: rankingPage },
      { path: "configuracoes", element: configuracoesPage },
      { path: "perfil", element: perfilPage },
    ],
  },
]);

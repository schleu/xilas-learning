import { Suspense, lazy, type ComponentType } from "react";
import { Navigate, createBrowserRouter } from "react-router-dom";
import { PageSkeleton } from "@/components/feedback/PageSkeleton";
import { AppShell } from "@/components/layout/AppShell";
import { isSupabaseConfigured } from "@/data/auth";
import { useAuth } from "@/features/auth/AuthContext";
import { NotFoundPage } from "@/features/errors/NotFoundPage";
import { RouteErrorPage } from "@/features/errors/RouteErrorPage";

function lazyPage<
  TModule extends Record<string, unknown>,
  TKey extends keyof TModule,
>(loader: () => Promise<TModule>, exportName: TKey) {
  const Component = lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as ComponentType };
  });

  return (
    <Suspense fallback={<PageSkeleton />}>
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
const revisoesPage = lazyPage(
  () => import("@/features/revisoes/RevisoesPage"),
  "RevisoesPage",
);
const cadernoErrosPage = lazyPage(
  () => import("@/features/revisoes/CadernoErrosPage"),
  "CadernoErrosPage",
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
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-4xl">
          <PageSkeleton />
        </div>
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
    errorElement: <RouteErrorPage />,
    handle: { title: "Entrar" },
  },
  {
    path: "/",
    element: <ProtectedLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: dashboardPage, handle: { title: "Hoje" } },
      {
        path: "concursos",
        element: concursosPage,
        handle: { title: "Concursos" },
      },
      {
        path: "concursos/:concursoSlug",
        element: concursoDetailPage,
        handle: { title: "Detalhes do Concurso" },
      },
      {
        path: "concursos/:concursoSlug/estudar",
        element: concursoEstudoPage,
        handle: { title: "Estudar Concurso" },
      },
      {
        path: "concursos/:concursoSlug/estudar/:assuntoSlug",
        element: concursoEstudoPage,
        handle: { title: "Estudar Concurso" },
      },
      { path: "estudo", element: estudoPage, handle: { title: "Estudo" } },
      {
        path: "estudo/:materiaSlug",
        element: materiaDetailPage,
        handle: { title: "Matéria" },
      },
      {
        path: "estudo/:materiaSlug/estudar",
        element: materiaEstudoPage,
        handle: { title: "Estudar Matéria" },
      },
      {
        path: "estudo/:materiaSlug/estudar/:assuntoSlug",
        element: materiaEstudoPage,
        handle: { title: "Estudar Matéria" },
      },
      {
        path: "atividades",
        element: atividadesHubPage,
        handle: { title: "Atividades" },
      },
      {
        path: "atividades/flashcards",
        element: flashcardsPage,
        handle: { title: "Flashcards" },
      },
      {
        path: "atividades/flipcards",
        element: flipcardsPage,
        handle: { title: "Flipcards" },
      },
      {
        path: "atividades/quiz",
        element: quizPage,
        handle: { title: "Quiz" },
      },
      {
        path: "atividades/quiz-escrito",
        element: quizEscritoPage,
        handle: { title: "Quiz Escrito" },
      },
      {
        path: "atividades/simulado",
        element: simuladoPage,
        handle: { title: "Simulado" },
      },
      {
        path: "revisoes",
        element: revisoesPage,
        handle: { title: "Revisões" },
      },
      {
        path: "caderno-de-erros",
        element: cadernoErrosPage,
        handle: { title: "Caderno de Erros" },
      },
      {
        path: "ranking",
        element: rankingPage,
        handle: { title: "Ranking" },
      },
      {
        path: "configuracoes",
        element: configuracoesPage,
        handle: { title: "Configurações" },
      },
      { path: "perfil", element: perfilPage, handle: { title: "Perfil" } },
      { path: "*", element: <NotFoundPage />, handle: { title: "Não encontrada" } },
    ],
  },
  {
    path: "*",
    element: <NotFoundPage />,
    errorElement: <RouteErrorPage />,
    handle: { title: "Não encontrada" },
  },
]);

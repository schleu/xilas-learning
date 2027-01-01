import { Navigate, createBrowserRouter } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { AtividadesHubPage } from "@/features/atividades/AtividadesHubPage";
import { FlashcardsPage } from "@/features/atividades/flashcards/FlashcardsPage";
import { FlipcardsPage } from "@/features/atividades/flipcards/FlipcardsPage";
import { QuizEscritoPage } from "@/features/atividades/quiz-escrito/QuizEscritoPage";
import { QuizPage } from "@/features/atividades/quiz/QuizPage";
import { SimuladoPage } from "@/features/atividades/simulado/SimuladoPage";
import { useAuth } from "@/features/auth/AuthContext";
import { LoginPage } from "@/features/auth/LoginPage";
import { PerfilPage } from "@/features/auth/PerfilPage";
import { ConfiguracoesPage } from "@/features/configuracoes/ConfiguracoesPage";
import { ConcursoEstudoPage } from "@/features/concursos/ConcursoEstudoPage";
import { ConcursoFormPage } from "@/features/concursos/ConcursoFormPage";
import { ConcursosPage } from "@/features/concursos/ConcursosPage";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { EstudoPage } from "@/features/estudo/EstudoPage";
import { MateriaDetailPage } from "@/features/estudo/MateriaDetailPage";
import { MateriaEstudoPage } from "@/features/estudo/MateriaEstudoPage";
import { RankingPage } from "@/features/gamificacao/RankingPage";
import { isSupabaseConfigured } from "@/lib/supabase";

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
    element: <LoginPage />,
  },
  {
    path: "/",
    element: <ProtectedLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "concursos", element: <ConcursosPage /> },
      { path: "concursos/novo", element: <ConcursoFormPage /> },
      { path: "concursos/:concursoSlug", element: <ConcursoFormPage /> },
      {
        path: "concursos/:concursoSlug/estudar",
        element: <ConcursoEstudoPage />,
      },
      {
        path: "concursos/:concursoSlug/estudar/:assuntoSlug",
        element: <ConcursoEstudoPage />,
      },
      { path: "estudo", element: <EstudoPage /> },
      { path: "estudo/:materiaSlug", element: <MateriaDetailPage /> },
      { path: "estudo/:materiaSlug/estudar", element: <MateriaEstudoPage /> },
      {
        path: "estudo/:materiaSlug/estudar/:assuntoSlug",
        element: <MateriaEstudoPage />,
      },
      { path: "atividades", element: <AtividadesHubPage /> },
      { path: "atividades/flashcards", element: <FlashcardsPage /> },
      { path: "atividades/flipcards", element: <FlipcardsPage /> },
      { path: "atividades/quiz", element: <QuizPage /> },
      { path: "atividades/quiz-escrito", element: <QuizEscritoPage /> },
      { path: "atividades/simulado", element: <SimuladoPage /> },
      { path: "ranking", element: <RankingPage /> },
      { path: "configuracoes", element: <ConfiguracoesPage /> },
      { path: "perfil", element: <PerfilPage /> },
    ],
  },
]);

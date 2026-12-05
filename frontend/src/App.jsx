import React from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import PlaceholderPage from "./components/PlaceholderPage.jsx";
import RoleRoute from "./components/RoleRoute.jsx";
import { getHomePath, useAuth } from "./context/AuthContext.jsx";
import CataloguePage from "./pages/CataloguePage.jsx";
import ConnexionPage from "./pages/ConnexionPage.jsx";
import DetailProduitPage from "./pages/DetailProduitPage.jsx";
import DetailDemandeModerationPage from "./pages/DetailDemandeModerationPage.jsx";
import DemandesModerationPage from "./pages/DemandesModerationPage.jsx";
import AdminCategoriesPage from "./pages/AdminCategoriesPage.jsx";
import AdminCommandesPage from "./pages/AdminCommandesPage.jsx";
import AdminModerateursPage from "./pages/AdminModerateursPage.jsx";
import AdminProduitsPage from "./pages/AdminProduitsPage.jsx";
import AdminUtilisateursPage from "./pages/AdminUtilisateursPage.jsx";
import FormulaireProduitVendeurPage from "./pages/FormulaireProduitVendeurPage.jsx";
import InscriptionClientPage from "./pages/InscriptionClientPage.jsx";
import InscriptionVendeurPage from "./pages/InscriptionVendeurPage.jsx";
import MaDemandePage from "./pages/MaDemandePage.jsx";
import PanierPage from "./pages/PanierPage.jsx";
import ProduitsVendeurPage from "./pages/ProduitsVendeurPage.jsx";
import SuppressionProduitVendeurPage from "./pages/SuppressionProduitVendeurPage.jsx";
import TableauBordVendeurPage from "./pages/TableauBordVendeurPage.jsx";

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={getHomePath(user?.role)} replace />;
}

function ProtectedPage({ roles, title, description }) {
  return (
    <RoleRoute allowedRoles={roles}>
      <PlaceholderPage title={title} description={description} />
    </RoleRoute>
  );
}

function LegacyModerationRedirect() {
  const { id } = useParams();
  return (
    <Navigate
      to={`/moderateur/demandes-vendeurs/${id}`}
      replace
    />
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/connexion" element={<ConnexionPage />} />
      <Route path="/inscription" element={<InscriptionClientPage />} />
      <Route path="/vendeur/devenir" element={<InscriptionVendeurPage />} />
      <Route path="/catalogue" element={<CataloguePage />} />
      <Route path="/catalogue/:id" element={<DetailProduitPage />} />
      <Route path="/panier" element={<PanierPage />} />
      <Route
        path="/commande/passer"
        element={
          <ProtectedPage roles={["CLIENT"]} title="Passer la commande" />
        }
      />
      <Route
        path="/commandes"
        element={<ProtectedPage roles={["CLIENT"]} title="Mes commandes" />}
      />
      <Route
        path="/commandes/:id"
        element={
          <ProtectedPage roles={["CLIENT"]} title="Détail de commande" />
        }
      />
      <Route
        path="/profil"
        element={<ProtectedPage roles={["CLIENT"]} title="Mon profil" />}
      />
      <Route
        path="/vendeur/ma-demande"
        element={
          <RoleRoute allowedRoles={["CLIENT", "VENDEUR"]}>
            <MaDemandePage />
          </RoleRoute>
        }
      />
      <Route
        path="/vendeur/tableau-de-bord"
        element={
          <RoleRoute allowedRoles={["VENDEUR"]}>
            <TableauBordVendeurPage />
          </RoleRoute>
        }
      />
      <Route
        path="/vendeur/produits"
        element={
          <RoleRoute allowedRoles={["VENDEUR"]}>
            <ProduitsVendeurPage />
          </RoleRoute>
        }
      />
      <Route
        path="/vendeur/produits/nouveau"
        element={
          <RoleRoute allowedRoles={["VENDEUR"]}>
            <FormulaireProduitVendeurPage />
          </RoleRoute>
        }
      />
      <Route
        path="/vendeur/produits/:id/modifier"
        element={
          <RoleRoute allowedRoles={["VENDEUR"]}>
            <FormulaireProduitVendeurPage />
          </RoleRoute>
        }
      />
      <Route
        path="/vendeur/produits/:id/supprimer"
        element={
          <RoleRoute allowedRoles={["VENDEUR"]}>
            <SuppressionProduitVendeurPage />
          </RoleRoute>
        }
      />
      <Route
        path="/vendeur/commandes"
        element={
          <ProtectedPage roles={["VENDEUR"]} title="Commandes reçues" />
        }
      />
      <Route
        path="/vendeur/commandes/:id"
        element={
          <ProtectedPage
            roles={["VENDEUR"]}
            title="Détail de commande reçue avec code"
          />
        }
      />
      <Route
        path="/vendeur/paiements"
        element={<ProtectedPage roles={["VENDEUR"]} title="Mes paiements" />}
      />
      <Route
        path="/moderateur/demandes-vendeurs"
        element={
          <RoleRoute allowedRoles={["MODERATEUR"]}>
            <DemandesModerationPage />
          </RoleRoute>
        }
      />
      <Route
        path="/moderateur/demandes-vendeurs/:id"
        element={
          <RoleRoute allowedRoles={["MODERATEUR"]}>
            <DetailDemandeModerationPage />
          </RoleRoute>
        }
      />
      <Route
        path="/moderateur/demandes-vendeurs/:id/refuser"
        element={
          <RoleRoute allowedRoles={["MODERATEUR"]}>
            <LegacyModerationRedirect />
          </RoleRoute>
        }
      />
      <Route
        path="/admin/utilisateurs"
        element={
          <RoleRoute allowedRoles={["ADMIN"]}>
            <AdminUtilisateursPage />
          </RoleRoute>
        }
      />
      <Route
        path="/admin/moderateurs"
        element={
          <RoleRoute allowedRoles={["ADMIN"]}>
            <AdminModerateursPage />
          </RoleRoute>
        }
      />
      <Route
        path="/admin/produits"
        element={
          <RoleRoute allowedRoles={["ADMIN"]}>
            <AdminProduitsPage />
          </RoleRoute>
        }
      />
      <Route
        path="/admin/commandes"
        element={
          <RoleRoute allowedRoles={["ADMIN"]}>
            <AdminCommandesPage />
          </RoleRoute>
        }
      />
      <Route
        path="/admin/categories"
        element={
          <RoleRoute allowedRoles={["ADMIN"]}>
            <AdminCategoriesPage />
          </RoleRoute>
        }
      />
      <Route
        path="/admin/statistiques"
        element={<ProtectedPage roles={["ADMIN"]} title="Statistiques" />}
      />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}

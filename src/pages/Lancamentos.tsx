import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import DynamicIcon from "@/components/DynamicIcon";
import Loading from "@/components/Loading";
import { useIsMobile } from "@/hooks/use-mobile";
import { Footer } from "@/components/Footer";
import { MonthNavigator } from "@/components/MonthNavigator";
import { useLancamentosLogic } from "@/hooks/useLancamentosLogic";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TransactionEditForm } from "@/components/TransactionEditForm";
import { cn } from "@/lib/utils";
import { LancamentosContent } from "@/components/LancamentosContent";
import { TotalRevenueCard } from "@/components/TotalRevenueCard";
import { TotalExpensesCard } from "@/components/TotalExpensesCard";
import { MonthlyRevenueBarChart } from "@/components/MonthlyRevenueBarChart";
import { MonthlyExpenseBarChart } from "@/components/MonthlyExpenseBarChart";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

import { useTransactionEdit } from "@/contexts/TransactionEditContext";

const Lancamentos = () => {
  const isMobile = useIsMobile();
  const navigate = useNavigate();

  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { openEditModal } = useTransactionEdit();

  const {
    selectedMonth,
    setSelectedMonth,
    handlePreviousMonth,
    handleNextMonth,
    setEditingTransaction,
    setFullEditingRevenue,
    setFullEditingExpense,
    loadingEditData,
    loadingPayInvoice,
    setLoadingPayInvoice,
    isEditModalOpen,
    setIsEditModalOpen,
    monthlyFilteredTransactions,
    fetchedCategories,
    cartoes,
    isLoading,
    handleDeleteTransaction,
    handleEditTransaction,
    handleUpdateTransaction,
    handleCancelEdit,
    editingTransaction,
    fullEditingRevenue,
    fullEditingExpense,
    queryClient: logicQueryClient,
    filterPaymentOptionId,
    setFilterPaymentOptionId,
    filterType,
    setFilterType,
    filterStatus,
    setFilterStatus,
    filterCategory,
    setFilterCategory,
    searchTerm,
    setSearchTerm,
    handleOptimisticToggleStatus,
    refetchCartoes,
    allRevenues,
    allExpenseInstallments,
  } = useLancamentosLogic(user);



  return (
    <div
      className={cn(
        "flex flex-col relative",
        isMobile ? "pt-[calc(3.5rem+env(safe-area-inset-top))] text-black h-[100dvh] overflow-hidden" : "pt-[72px] global-bg min-h-screen"
      )}
      style={isMobile ? { background: "var(--app-background-mobile)" } : undefined}
    >

      {/* HEADER PREMIUM — FINTECH STYLE (LANCAMENTOS THEME) */}
      {!isMobile && (
        <div className="relative h-[220px] w-full overflow-hidden bg-transparent">
          <div className="container-app relative z-10 pt-[28px] md:pt-[42px] flex justify-between items-start">
            <div>
              <div className="flex items-start gap-3">
                <div
                  className="btn-3d btn-3d-icon p-2 rounded-xl flex items-center justify-center border-none cursor-default h-auto w-auto mt-1"
                  style={{ "--cor-topo": "#FFFFFF", "--cor-base": "#F1F5F9" } as any}
                >
                  <span className="text-xl select-none">🧾</span>
                </div>
                <div className="flex flex-col" style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}>
                  <h1 className="text-[24px] font-bold text-[#1e3a8a] tracking-[-0.02em] leading-tight -mt-0.5 antialiased">
                    Lançamentos
                  </h1>
                  <p className="text-[13.5px] font-medium text-[#526277] tracking-[0.01em] mt-0.5 antialiased">
                    Registro de Despesas e Receitas
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => navigate(-1)}
              style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}
              className="flex items-center gap-1.5 font-semibold text-sm text-[#246BC0] hover:text-[#1E56A0] hover:bg-[#EAF3FF]/80 px-3 py-1.5 rounded-[10px] transition-colors duration-150 bg-transparent border-none outline-none focus:outline-none shadow-none mt-1.5 mr-1 cursor-pointer antialiased"
            >
              <DynamicIcon name="ArrowLeft" className="h-[17px] w-[17px]" strokeWidth={2.3} />
              Voltar
            </button>
          </div>
        </div>
      )}

      <main
        className={cn(
          "container-app relative z-20 flex-grow",
          isMobile ? "pt-0 pb-0 flex flex-col flex-1 min-h-0" : "-mt-[86px] pb-8 space-y-6"
        )}
        style={isMobile ? {
          background: "linear-gradient(180deg, var(--app-background-mobile) 0px, var(--app-background-mobile) 74px, #FAFDFE 112px, #FDFEFF 142px, #FFFFFF 168px, #FFFFFF 100%)"
        } : undefined}
      >
        <div className={cn("relative flex items-center justify-center w-full shrink-0", isMobile ? "mt-0 mb-[7px] h-8" : "-mt-[63px] mb-4 h-10")}>
          <MonthNavigator
            selectedMonth={selectedMonth}
            onPreviousMonth={handlePreviousMonth}
            onNextMonth={handleNextMonth}
            onSelectMonth={setSelectedMonth}
            isMobile={isMobile}
            refinedDesktop={!isMobile}
            onBack={undefined}
            backButtonColor="#E54D4D"
            hasFiltersActive={!isMobile && (filterType !== "all" || filterCategory !== "all" || filterPaymentOptionId !== "all" || filterStatus !== "all" || searchTerm !== "")}
            onClearFilters={() => {
              setFilterType("all");
              setFilterStatus("all");
              setFilterCategory("all");
              setFilterPaymentOptionId("all");
              setSearchTerm("");
            }}
          />
        </div>

        <LancamentosContent
          editingTransaction={editingTransaction}
          fullEditingRevenue={fullEditingRevenue}
          fullEditingExpense={fullEditingExpense}
          onUpdateTransaction={handleUpdateTransaction}
          onCancelEdit={handleCancelEdit}
          onDeleteTransaction={handleDeleteTransaction}
          allCategories={fetchedCategories}
          isMobile={isMobile}
          monthlyFilteredTransactions={monthlyFilteredTransactions}
          cartoes={cartoes}
          user={user}
          onEditTransaction={openEditModal}
          queryClient={logicQueryClient}
          filterPaymentOptionId={filterPaymentOptionId}
          setFilterPaymentOptionId={setFilterPaymentOptionId}
          loadingPayInvoice={loadingPayInvoice}
          setLoadingPayInvoice={setLoadingPayInvoice}
          selectedMonth={selectedMonth}
          setSelectedMonth={setSelectedMonth}
          onToggleTransactionStatus={handleOptimisticToggleStatus}
          filterType={filterType}
          setFilterType={setFilterType}
          filterStatus={filterStatus}
          setFilterStatus={setFilterStatus}
          filterCategory={filterCategory}
          setFilterCategory={setFilterCategory}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          isLoading={isLoading}
        />
      </main>
      {!isMobile && (
        <Footer
          isMobile={isMobile}
          className="mt-auto pt-8"
          user={user}
        />
      )}
      {isEditModalOpen && loadingEditData && (
        <div className="absolute inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm animate-fade-in">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      )}
    </div >
  );
};

export default Lancamentos;

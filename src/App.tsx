import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import {
  Book,
  CategoryItem,
  CopyStatus,
  DatabaseMatchedBook,
  ExistingCatalogMatch,
  ExtractedBookCandidate,
  ProcessingRecord,
  ScreenId,
  SystemSettings,
} from './types/library';
import { DEFAULT_SETTINGS } from './data/mockData';
import {
  addBookCopiesApi,
  ApiRequestError,
  createBookApi,
  createCategoryApi,
  deleteBookApi,
  deleteCategoryApi,
  fetchAllBooksApi,
  fetchCategoriesApi,
  fetchCurrentAdminSession,
  loginAdminApi,
  lookupCatalogAvailabilityAfterIdentification,
  processBookCoverImage,
  submitCategoryCorrectionApi,
  updateBookApi,
  updateCategoryApi,
  updateCopyStatusApi,
} from './services/api';
import { LoginScreen } from './components/LoginScreen';
import { SidebarLayout } from './components/SidebarLayout';
import { DashboardScreen } from './components/DashboardScreen';
import { ScanBookScreen, ScanPayload } from './components/ScanBookScreen';
import { AiProcessingScreen } from './components/AiProcessingScreen';
import {
  BookVerificationScreen,
  VerifiedBookPayload,
} from './components/BookVerificationScreen';
import { BookCollectionScreen } from './components/BookCollectionScreen';
import { AvailabilityManagementScreen } from './components/AvailabilityManagementScreen';
import { CategoryManagementScreen } from './components/CategoryManagementScreen';
import { ProcessingHistoryScreen } from './components/ProcessingHistoryScreen';
import { SettingsScreen } from './components/SettingsScreen';

function toPercent(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0;
  return value <= 1 ? Number((value * 100).toFixed(1)) : Number(value.toFixed(1));
}

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(() =>
    window.sessionStorage.getItem('smartlib_admin_token')
  );
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');

  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [history, setHistory] = useState<ProcessingRecord[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);

  const [activeScanPayload, setActiveScanPayload] = useState<ScanPayload | null>(null);
  const [processingPhase, setProcessingPhase] = useState<'processing' | 'completed' | 'error'>(
    'processing'
  );
  const [processingError, setProcessingError] = useState<{
    message: string;
    status: number | null;
  } | null>(null);
  const [activeCandidate, setActiveCandidate] = useState<ExtractedBookCandidate | null>(null);
  const [isScanningInFlight, setIsScanningInFlight] = useState(false);
  const scanLockRef = useRef(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  }, []);

  const refreshCatalogFromBackend = useCallback(async () => {
    try {
      const [liveBooks, liveCategories] = await Promise.all([
        fetchAllBooksApi(),
        fetchCategoriesApi(),
      ]);
      setBooks(liveBooks);
      setCategories(liveCategories);
    } catch (err) {
      const msg =
        err instanceof ApiRequestError
          ? err.detail
          : 'Unable to sync catalog from FastAPI backend.';
      showToast(msg);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      if (!authToken) return;
      try {
        const session = await fetchCurrentAdminSession(authToken);
        if (!active) return;
        if (session.role === 'admin') {
          setSettings((prev) => ({
            ...prev,
            operatorEmail: session.email,
            operatorName: session.name,
          }));
          setIsAuthenticated(true);
          await refreshCatalogFromBackend();
        } else {
          window.sessionStorage.removeItem('smartlib_admin_token');
          setAuthToken(null);
        }
      } catch {
        if (!active) return;
        window.sessionStorage.removeItem('smartlib_admin_token');
        setAuthToken(null);
      }
    };
    void restoreSession();
    return () => {
      active = false;
    };
  }, [authToken, refreshCatalogFromBackend]);

  const authenticateWithBackend = async (
    email: string,
    password: string
  ): Promise<string | null> => {
    try {
      const auth = await loginAdminApi(email, password);
      if (auth.user.role !== 'admin') {
        return 'Administrator credentials are required for the operator console.';
      }
      setAuthToken(auth.access_token);
      window.sessionStorage.setItem('smartlib_admin_token', auth.access_token);
      setSettings((prev) => ({
        ...prev,
        operatorEmail: auth.user.email,
        operatorName: auth.user.name,
      }));
      return null;
    } catch (err) {
      if (err instanceof ApiRequestError) {
        return err.detail;
      }
      return 'Unable to reach backend authentication service.';
    }
  };

  const handleLogin = async (email: string, password: string): Promise<string | null> => {
    setSettings((prev) => ({ ...prev, operatorEmail: email }));
    const err = await authenticateWithBackend(email, password);
    if (err) {
      return err;
    }
    setIsAuthenticated(true);
    setActiveScreen('dashboard');
    await refreshCatalogFromBackend();
    return null;
  };

  const runRealScanPipeline = async (payload: ScanPayload, tokenOverride?: string | null) => {
    if (scanLockRef.current) return;
    scanLockRef.current = true;
    setIsScanningInFlight(true);
    setActiveScanPayload(payload);
    setActiveCandidate(null);
    setProcessingError(null);
    setProcessingPhase('processing');
    setActiveScreen('processing');

    const tokenToUse = tokenOverride !== undefined ? tokenOverride : authToken;

    try {
      const res = await processBookCoverImage(payload.imageFile, tokenToUse, true);

      const identifiedTitle = res.identified_book?.title || '';
      const identifiedAuthor = res.identified_book?.author || '';
      const identifiedPublisher = res.identified_book?.publisher || '';
      const identifiedIsbn = res.identified_book?.isbn || '';

      // Strictly use backend post-OCR Supabase match (never invent or fall back to mock data)
      const dbMatch = res.database_match || null;
      let catalogMatch: ExistingCatalogMatch | null = res.existing_catalog_match || null;
      if (dbMatch?.matched_book) {
        catalogMatch = {
          book_id: dbMatch.matched_book.book_id,
          title: dbMatch.matched_book.title,
          isbn: dbMatch.matched_book.isbn,
          total_copies: dbMatch.matched_book.total_copies,
          available_copies: dbMatch.matched_book.available_copies,
          issued_copies: dbMatch.matched_book.issued_copies,
          status: dbMatch.matched_book.status,
          match_score: dbMatch.matched_book.match_score,
          matched_by: dbMatch.matched_book.matched_by,
        };
      } else if (!dbMatch && (identifiedIsbn || identifiedTitle)) {
        catalogMatch = await lookupCatalogAvailabilityAfterIdentification({
          isbn: identifiedIsbn,
          title: identifiedTitle,
        });
      }

      const candidate: ExtractedBookCandidate = {
        imageUrl: payload.imageUrl,
        imageName: payload.imageName,
        title: identifiedTitle,
        author: identifiedAuthor,
        publisher: identifiedPublisher,
        isbn: identifiedIsbn,
        predictedSubject: res.predicted_subject || '',
        predictedCategory: res.predicted_category || '',
        confidenceScore: toPercent(res.confidence_scores?.overall),
        fieldConfidence: {
          title: toPercent(res.confidence_scores?.title_ocr),
          author: toPercent(res.confidence_scores?.author_ocr),
          publisher: toPercent(res.confidence_scores?.publisher_ocr),
          isbn: toPercent(res.confidence_scores?.isbn),
          classification: toPercent(res.confidence_scores?.classification),
        },
        rawOcrLines: res.extracted_text || [],
        processingTimeMs: res.processing_time_ms || 0,
        processingStatus: res.processing_status,
        identificationSource: res.identification_source,
        matchCertainty: res.match_certainty,
        requiresManualVerification: res.requires_manual_verification,
        classifierTrained: res.classifier_trained,
        existingCatalogMatch: catalogMatch,
        databaseMatch: dbMatch,
        warnings: res.warnings || [],
        qualityMetrics: res.quality_metrics,
        detectedTextRegionsCount: res.detected_text_regions_count,
      };

      setActiveCandidate(candidate);
      setProcessingPhase('completed');
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setProcessingError({ message: err.detail, status: err.status });
      } else {
        setProcessingError({
          message:
            err instanceof Error
              ? err.message
              : 'Network error communicating with FastAPI scanning endpoint.',
          status: null,
        });
      }
      setProcessingPhase('error');
    } finally {
      scanLockRef.current = false;
      setIsScanningInFlight(false);
    }
  };

  const handleConfirmDatabaseMatch = (selected: DatabaseMatchedBook) => {
    setActiveCandidate((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        title: selected.title,
        author: selected.author,
        publisher: selected.publisher || prev.publisher,
        isbn: selected.isbn,
        predictedCategory: selected.category_name || prev.predictedCategory,
        existingCatalogMatch: {
          book_id: selected.book_id,
          title: selected.title,
          isbn: selected.isbn,
          total_copies: selected.total_copies,
          available_copies: selected.available_copies,
          issued_copies: selected.issued_copies,
          status: selected.status,
          match_score: selected.match_score,
          matched_by: 'manual_confirmation',
        },
        databaseMatch: {
          database_checked: true,
          match_status: 'matched',
          matched_book: selected,
          candidate_matches: prev.databaseMatch?.candidate_matches || [selected],
          message: `Confirmed match: "${selected.title}" (${selected.available_copies}/${selected.total_copies} available).`,
        },
      };
    });
    showToast(`Confirmed database match for "${selected.title}".`);
  };

  const handleProcessBook = (payload: ScanPayload) => {
    void runRealScanPipeline(payload);
  };

  const handleSaveVerifiedBook = async (verified: VerifiedBookPayload) => {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10);
    const timeStr = now.toTimeString().slice(0, 5);
    const timestamp = `${dateStr} ${timeStr}`;

    const catObj = categories.find(
      (c) => c.name.toLowerCase() === verified.category.toLowerCase()
    );

    try {
      await createBookApi(
        {
          title: verified.title,
          author: verified.author,
          publisher: verified.publisher,
          isbn: verified.isbn,
          category_id: catObj?.id ?? null,
          description: verified.subject,
          cover_image_url: verified.coverUrl.startsWith('blob:') ? '' : verified.coverUrl,
          initial_copies: verified.copyCount,
        },
        authToken
      );

      if (
        verified.wasCorrected &&
        verified.category &&
        verified.category !== verified.originalPredictedCategory
      ) {
        void submitCategoryCorrectionApi(
          {
            title: verified.title,
            author: verified.author,
            description: verified.subject,
            ocr_text: verified.ocrLines,
            predicted_category: verified.originalPredictedCategory || null,
            corrected_category: verified.category,
          },
          authToken
        );
      }

      const newRecord: ProcessingRecord = {
        id: `proc-${Date.now()}`,
        timestamp,
        coverUrl: verified.coverUrl,
        detectedTitle: verified.title,
        isbn: verified.isbn,
        predictedCategory: verified.category,
        confidenceScore: verified.confidenceScore,
        status: verified.wasCorrected ? 'Corrected & Saved' : 'Verified',
        operatorName: settings.operatorName,
        durationMs: activeCandidate?.processingTimeMs || 0,
        ocrSummary: `${verified.author} | ${verified.publisher} | ${verified.copyCount} copies registered`,
      };

      await refreshCatalogFromBackend();
      setHistory((prev) => [newRecord, ...prev]);
      setActiveCandidate(null);
      setActiveScanPayload(null);
      setActiveScreen('collection');
      showToast(`"${verified.title}" saved to Supabase with ${verified.copyCount} available copies.`);
    } catch (err) {
      const msg =
        err instanceof ApiRequestError
          ? err.detail
          : 'Failed to save book to Supabase database.';
      showToast(msg);
    }
  };

  const handleUpdateBook = async (updated: Book) => {
    const catObj = categories.find(
      (c) => c.name.toLowerCase() === updated.category.toLowerCase()
    );
    try {
      await updateBookApi(
        updated.id,
        {
          title: updated.title,
          author: updated.author,
          publisher: updated.publisher,
          isbn: updated.isbn,
          category_id: catObj?.id ?? null,
          description: updated.subject,
        },
        authToken
      );
      await refreshCatalogFromBackend();
      showToast(`Updated metadata for "${updated.title}".`);
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.detail : 'Failed to update book.');
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    const target = books.find((b) => b.id === bookId);
    try {
      await deleteBookApi(bookId, authToken);
      await refreshCatalogFromBackend();
      if (target) {
        showToast(`Removed "${target.title}" from catalog.`);
      }
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.detail : 'Failed to delete book.');
    }
  };

  const handleToggleCopyStatus = async (
    _bookId: string,
    copyId: string,
    nextStatus: CopyStatus
  ) => {
    try {
      await updateCopyStatusApi(copyId, nextStatus, authToken);
      await refreshCatalogFromBackend();
      showToast(`Copy status updated to ${nextStatus}.`);
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.detail : 'Failed to update copy status.');
    }
  };

  const handleAddCopy = async (bookId: string) => {
    try {
      await addBookCopiesApi(bookId, 1, authToken);
      await refreshCatalogFromBackend();
      showToast('Added 1 new available copy to inventory.');
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.detail : 'Failed to add physical copy.');
    }
  };

  const handleAddCategory = async (cat: Omit<CategoryItem, 'id' | 'createdAt'>) => {
    try {
      const created = await createCategoryApi(
        { category_name: cat.name, description: cat.description },
        authToken
      );
      await refreshCatalogFromBackend();
      showToast(`Created academic category "${created.name}".`);
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.detail : 'Failed to create category.');
    }
  };

  const handleUpdateCategory = async (updated: CategoryItem) => {
    try {
      await updateCategoryApi(
        updated.id,
        { category_name: updated.name, description: updated.description },
        authToken
      );
      await refreshCatalogFromBackend();
      showToast(`Updated category "${updated.name}".`);
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.detail : 'Failed to update category.');
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    const target = categories.find((c) => c.id === catId);
    try {
      await deleteCategoryApi(catId, authToken);
      await refreshCatalogFromBackend();
      if (target) {
        showToast(`Deleted category "${target.name}".`);
      }
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.detail : 'Failed to delete category.');
    }
  };

  const handleResetDemoData = async () => {
    setSettings(DEFAULT_SETTINGS);
    setActiveCandidate(null);
    setActiveScanPayload(null);
    await refreshCatalogFromBackend();
    showToast('Synchronized live library catalog from Supabase.');
  };

  if (!isAuthenticated) {
    return <LoginScreen onLogin={handleLogin} defaultEmail={settings.operatorEmail} />;
  }

  return (
    <SidebarLayout
      activeScreen={activeScreen}
      onNavigate={(screen) => {
        if (screen === 'processing' && !activeScanPayload) {
          setActiveScreen('scan');
          return;
        }
        if (screen === 'verification' && !activeCandidate) {
          setActiveScreen('scan');
          return;
        }
        setActiveScreen(screen);
      }}
      onLogout={() => {
        window.sessionStorage.removeItem('smartlib_admin_token');
        setAuthToken(null);
        setIsAuthenticated(false);
      }}
      operatorName={settings.operatorName}
      institutionName={settings.institutionName}
      pendingVerification={Boolean(activeCandidate)}
    >
      {activeScreen === 'dashboard' && (
        <DashboardScreen
          books={books}
          categories={categories}
          onNavigate={setActiveScreen}
        />
      )}

      {activeScreen === 'scan' && (
        <ScanBookScreen
          onProcessBook={handleProcessBook}
          isProcessing={isScanningInFlight}
          authToken={authToken}
        />
      )}

      {activeScreen === 'processing' && activeScanPayload && (
        <AiProcessingScreen
          phase={processingPhase}
          imageUrl={activeScanPayload.imageUrl}
          imageName={activeScanPayload.imageName}
          candidate={activeCandidate}
          errorMessage={processingError?.message || null}
          errorStatus={processingError?.status ?? null}
          onCompleteToVerification={() => setActiveScreen('verification')}
          onCancelScan={() => {
            setActiveCandidate(null);
            setActiveScanPayload(null);
            setProcessingError(null);
            setActiveScreen('scan');
          }}
          onRetryScan={() => {
            if (activeScanPayload) {
              void runRealScanPipeline(
                activeScanPayload,
                window.sessionStorage.getItem('smartlib_admin_token')
              );
            }
          }}
          onBackendSignIn={authenticateWithBackend}
          onConfirmDatabaseMatch={handleConfirmDatabaseMatch}
        />
      )}

      {activeScreen === 'verification' && activeCandidate && (
        <BookVerificationScreen
          candidate={activeCandidate}
          categories={categories}
          defaultCopyCount={settings.defaultCopyCount}
          onSaveBook={handleSaveVerifiedBook}
          onBackToScan={() => setActiveScreen('scan')}
        />
      )}

      {activeScreen === 'collection' && (
        <BookCollectionScreen
          books={books}
          categories={categories}
          onUpdateBook={handleUpdateBook}
          onDeleteBook={handleDeleteBook}
        />
      )}

      {activeScreen === 'availability' && (
        <AvailabilityManagementScreen
          books={books}
          categories={categories}
          onToggleCopyStatus={handleToggleCopyStatus}
          onAddCopy={handleAddCopy}
        />
      )}

      {activeScreen === 'categories' && (
        <CategoryManagementScreen
          categories={categories}
          books={books}
          onAddCategory={handleAddCategory}
          onUpdateCategory={handleUpdateCategory}
          onDeleteCategory={handleDeleteCategory}
        />
      )}

      {activeScreen === 'history' && <ProcessingHistoryScreen records={history} />}

      {activeScreen === 'settings' && (
        <SettingsScreen
          settings={settings}
          onSaveSettings={(next) => {
            setSettings(next);
            showToast('System settings updated.');
          }}
          onResetDemoData={handleResetDemoData}
        />
      )}

      {/* Global Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white px-4 py-3 rounded-xl shadow-2xl border border-slate-700 flex items-center gap-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs font-medium leading-snug">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white ml-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </SidebarLayout>
  );
}

export default App;

import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { 
  ArrowRight, 
  Globe, 
  ShieldCheck, 
  Zap, 
  LayoutDashboard, 
  ChevronRight,
  TrendingUp,
  Truck,
  FileText,
  LogIn,
  Menu,
  X,
  Percent,
  ScanEye,
  Gavel,
  Container,
  Check,
  Mail,
  Lock,
  AlertCircle,
  Upload,
  Building,
  User,
  MapPin,
  Loader2,
  Briefcase,
  RefreshCw,
  Keyboard
} from "lucide-react";
import { GoogleGenAI, Type } from "@google/genai";

// --- Types & Constants ---

type Screen = 
  | 'SCR-0000' // Landing
  | 'SCR-0001' // Login
  | 'SCR-0002' // Signup Entry (Terms)
  | 'SCR-0002-1' // Signup Terms (Alias for dev)
  | 'SCR-0002-2' // Signup Info
  | 'SCR-0003-1' // Approval Pending
  | 'SCR-0003-2' // Approval Complete
  | 'SCR-0100' // Dashboard
  | 'SCR-0200' // Register Vehicle
  ;

interface AppState {
  currentScreen: Screen;
  isAuthenticated: boolean;
  userRole: 'guest' | 'dealer' | 'admin';
}

const INITIAL_STATE: AppState = {
  currentScreen: 'SCR-0000',
  isAuthenticated: false,
  userRole: 'guest',
};

// --- Services ---

// DIR-01: Mock Data Service
const MockDataService = {
  injectMasterSchema: () => {
    console.log("[DEV] Injecting Master Mock Data Schema...");
    return {
      user: {
        uid: "mock-dealer-001",
        displayName: "Best Cars Co.",
        verified: true,
        company: "Best Export Motors",
        bizRegNo: "123-45-67890",
        representative: "Kim Dealer"
      },
      stats: {
        activeListings: 12,
        pendingInspections: 3,
        soldLastMonth: 8
      }
    };
  }
};

// DIR-02: Gemini AI Service
const GeminiService = {
  extractBusinessInfo: async (file: File) => {
    try {
      // Note: API Key must be in process.env.API_KEY
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // Convert File to Base64
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
           const result = reader.result as string;
           // Remove data:image/...;base64, prefix
           const base64 = result.split(',')[1];
           resolve(base64);
        };
        reader.onerror = error => reject(error);
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: file.type,
                data: base64Data
              }
            },
            {
              text: `Analyze this image. It is expected to be a Korean Business Registration Certificate (사업자등록증).
              
              Task:
              1. Validate if the image is a legible business document.
              2. If the image is too blurry, too dark, or irrelevant, return a JSON with an "error" field explaining the issue (e.g., "Image too blurry", "Document not found").
              3. If valid, extract the following details:
                 - Company Name (companyName)
                 - Business Registration Number (businessRegNo)
                 - Representative Name (representativeName)
              
              Return the result strictly as JSON.`
            }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              companyName: { type: Type.STRING },
              businessRegNo: { type: Type.STRING },
              representativeName: { type: Type.STRING },
              error: { type: Type.STRING, description: "Error message if extraction fails or image is invalid" }
            }
          }
        }
      });

      const text = response.text;
      if (!text) throw new Error("No response received from AI service.");
      
      const result = JSON.parse(text);

      if (result.error) {
        throw new Error(result.error);
      }

      // Basic validation: at least one field should be present
      if (!result.companyName && !result.businessRegNo && !result.representativeName) {
        throw new Error("Could not detect any business information. The image might be unclear.");
      }

      return result;
    } catch (error: any) {
      console.error("Gemini OCR Error:", error);
      
      // Standardize error messages for the UI
      let userMessage = "Failed to process image. Please try again or enter manually.";
      const errorStr = (error.message || "").toLowerCase();

      if (errorStr.includes("blurry")) {
        userMessage = "Image is too blurry. Please upload a clear photo.";
      } else if (errorStr.includes("document") || errorStr.includes("not found")) {
        userMessage = "Document not recognized. Please upload a valid Business Registration Certificate.";
      } else if (errorStr.includes("json")) {
        userMessage = "Data extraction failed. Please try a different image.";
      }

      throw new Error(userMessage);
    }
  }
};

// --- Components ---

// 1. Reusable UI Components
const Button = ({ 
  children, 
  variant = 'primary', 
  onClick, 
  className = "",
  disabled = false,
  loading = false,
  icon: Icon
}: { 
  children?: React.ReactNode, 
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger', 
  onClick?: () => void,
  className?: string,
  disabled?: boolean,
  loading?: boolean,
  icon?: React.ElementType
}) => {
  const baseStyle = "inline-flex items-center justify-center px-6 py-3 rounded-lg font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-fmax-primary disabled:opacity-50 disabled:cursor-not-allowed";
  
  const variants = {
    primary: "bg-fmax-primary hover:bg-primaryHover text-white shadow-lg shadow-fmax-primary/20 border border-transparent",
    secondary: "bg-fmax-accent text-white hover:bg-accent/90",
    outline: "border border-fmax-border text-fmax-text-main hover:bg-fmax-surface",
    ghost: "text-fmax-text-sub hover:text-fmax-primary hover:bg-fmax-surface",
    danger: "bg-fmax-error text-white hover:bg-red-700"
  };

  return (
    <button 
      onClick={onClick} 
      className={`${baseStyle} ${variants[variant]} ${className}`}
      disabled={disabled || loading}
    >
      {loading ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : Icon && <Icon className="ml-2 w-4 h-4 order-last" />}
      {children}
    </button>
  );
};

const Card = ({ children, className = "" }: { children?: React.ReactNode, className?: string }) => (
  <div className={`bg-white border border-fmax-border rounded-xl shadow-fmax-card p-6 ${className}`}>
    {children}
  </div>
);

const Badge = ({ children }: { children?: React.ReactNode }) => (
  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-fmax-primary/10 text-fmax-primary border border-fmax-primary/20 tracking-wide uppercase">
    {children}
  </span>
);

const Input = ({ 
  label, 
  type = "text", 
  placeholder, 
  value, 
  onChange,
  icon: Icon,
  readOnly = false,
  helperText
}: { 
  label: string, 
  type?: string, 
  placeholder?: string, 
  value?: string, 
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void,
  icon?: React.ElementType,
  readOnly?: boolean,
  helperText?: string
}) => (
  <div className="space-y-1.5 w-full">
    <label className="block text-sm font-medium text-fmax-text-main">{label}</label>
    <div className="relative">
      {Icon && (
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-fmax-text-sub">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <input
        type={type}
        className={`block w-full rounded-lg border-fmax-border bg-white text-fmax-text-main shadow-sm focus:border-fmax-primary focus:ring-fmax-primary sm:text-sm py-3 px-4 ${Icon ? 'pl-10' : ''} ${readOnly ? 'bg-fmax-surface text-fmax-text-sub cursor-not-allowed' : ''}`}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        readOnly={readOnly}
      />
    </div>
    {helperText && <p className="text-xs text-fmax-text-sub">{helperText}</p>}
  </div>
);

const Checkbox = ({ 
  id, 
  checked, 
  onChange, 
  label, 
  subLabel,
  required = false
}: { 
  id: string, 
  checked: boolean, 
  onChange: (checked: boolean) => void, 
  label: string, 
  subLabel?: string,
  required?: boolean
}) => (
  <label htmlFor={id} className="flex items-start gap-3 cursor-pointer p-3 rounded-lg hover:bg-fmax-surface transition-colors checkbox-wrapper">
    <div className="flex items-center h-5 mt-0.5">
      <input
        id={id}
        type="checkbox"
        className="hidden"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <div className={`w-5 h-5 rounded border ${checked ? 'border-fmax-primary bg-fmax-primary' : 'border-gray-300 bg-white'} flex items-center justify-center transition-colors`}>
        <Check className="w-3.5 h-3.5 text-white hidden" />
      </div>
    </div>
    <div className="flex-1">
      <div className="text-sm font-medium text-fmax-text-main">
        {required && <span className="text-fmax-primary mr-1">[필수]</span>}
        {!required && <span className="text-fmax-text-sub mr-1">[선택]</span>}
        {label}
      </div>
      {subLabel && <div className="text-xs text-fmax-text-sub mt-1">{subLabel}</div>}
    </div>
  </label>
);

// --- SCR-0001: Login Screen ---
const LoginPage = ({ onNavigate, onLogin }: { onNavigate: (screen: Screen) => void, onLogin: () => void }) => {
  return (
    <div className="min-h-screen bg-fmax-surface flex items-center justify-center p-4">
      <div className="w-full max-w-[420px]">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-fmax-primary text-white mb-4 shadow-lg shadow-fmax-primary/30">
            <span className="font-bold text-xl">F</span>
          </div>
          <h2 className="text-2xl font-bold text-fmax-text-main">Welcome Back</h2>
          <p className="text-fmax-text-sub mt-2 text-sm">Sign in to access your export dashboard</p>
        </div>

        <Card>
          <div className="space-y-6">
            <Input label="Email Address" type="email" placeholder="ceo@company.com" icon={Mail} />
            <div className="space-y-1.5">
               <Input label="Password" type="password" placeholder="••••••••" icon={Lock} />
               <div className="flex justify-end">
                 <button className="text-xs text-fmax-text-sub hover:text-fmax-primary font-medium">Forgot Password?</button>
               </div>
            </div>

            <Button className="w-full" onClick={onLogin}>Sign In</Button>
            
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-fmax-border"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-fmax-text-sub">Or continue with</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button className="flex items-center justify-center px-4 py-2 border border-fmax-border rounded-lg hover:bg-fmax-surface transition-colors">
                 <span className="text-sm font-medium text-fmax-text-main">Google</span>
              </button>
              <button className="flex items-center justify-center px-4 py-2 border border-fmax-border rounded-lg hover:bg-fmax-surface transition-colors">
                 <span className="text-sm font-medium text-fmax-text-main">Kakao</span>
              </button>
            </div>
          </div>
        </Card>

        <p className="mt-8 text-center text-sm text-fmax-text-sub">
          Don't have an account?{" "}
          <button onClick={() => onNavigate('SCR-0002')} className="font-semibold text-fmax-primary hover:text-primaryHover">
            Sign up for free
          </button>
        </p>
      </div>
    </div>
  );
};

// --- SCR-0002-1: Signup Terms Screen ---
const SignupTermsPage = ({ onNavigate, onSkip }: { onNavigate: (screen: Screen) => void, onSkip: () => void }) => {
  const [agreements, setAgreements] = useState({
    all: false,
    terms: false,
    privacy: false,
    marketing: false
  });

  const handleAllCheck = (checked: boolean) => {
    setAgreements({
      all: checked,
      terms: checked,
      privacy: checked,
      marketing: checked
    });
  };

  const handleSingleCheck = (key: keyof typeof agreements, checked: boolean) => {
    const newAgreements = { ...agreements, [key]: checked };
    // Update 'all' based on individual checks
    const allChecked = newAgreements.terms && newAgreements.privacy && newAgreements.marketing;
    setAgreements({ ...newAgreements, all: allChecked });
  };

  const isNextEnabled = agreements.terms && agreements.privacy;

  return (
    <div className="min-h-screen bg-fmax-bg flex flex-col items-center pt-10 pb-20 px-4">
      {/* Stepper Header */}
      <div className="w-full max-w-[600px] mb-10">
        <div className="flex justify-between items-center mb-2">
           <h2 className="text-2xl font-bold text-fmax-text-main">Create Account</h2>
           <span className="text-sm text-fmax-text-sub">Step 1 of 4</span>
        </div>
        <div className="h-1.5 w-full bg-fmax-border rounded-full overflow-hidden flex">
          <div className="w-1/4 h-full bg-fmax-primary"></div>
          <div className="w-3/4 h-full bg-transparent"></div>
        </div>
        <div className="flex justify-between mt-2 text-xs font-medium text-fmax-text-sub">
          <span className="text-fmax-primary">Terms</span>
          <span>Info</span>
          <span>Review</span>
          <span>Done</span>
        </div>
      </div>

      <div className="w-full max-w-[600px] space-y-6">
        <Card>
          <div className="space-y-6">
            <div className="bg-fmax-surface p-4 rounded-lg border border-fmax-border">
              <Checkbox 
                id="agree-all" 
                checked={agreements.all} 
                onChange={handleAllCheck} 
                label="약관 전체 동의" 
                subLabel="서비스 이용약관, 개인정보 수집 및 이용, 마케팅 수신(선택)에 모두 동의합니다."
              />
            </div>

            <div className="space-y-1">
              <Checkbox 
                id="term-service" 
                checked={agreements.terms} 
                onChange={(c) => handleSingleCheck('terms', c)} 
                label="서비스 이용약관 동의" 
                required 
              />
              <div className="h-24 bg-fmax-surface rounded border border-fmax-border p-3 overflow-y-auto text-xs text-fmax-text-sub leading-relaxed ml-11">
                제 1 조 (목적) 본 약관은 ForwardMax(이하 "회사")가 제공하는 중고차 수출 플랫폼 서비스의 이용과 관련하여 회사와 회원 간의 권리, 의무 및 책임사항을 규정함을 목적으로 합니다...
              </div>
            </div>

            <div className="space-y-1">
              <Checkbox 
                id="term-privacy" 
                checked={agreements.privacy} 
                onChange={(c) => handleSingleCheck('privacy', c)} 
                label="개인정보 수집 및 이용 동의" 
                required 
              />
            </div>

            <div className="space-y-1">
              <Checkbox 
                id="term-marketing" 
                checked={agreements.marketing} 
                onChange={(c) => handleSingleCheck('marketing', c)} 
                label="마케팅 정보 수신 동의" 
              />
            </div>
          </div>
        </Card>

        <div className="flex flex-col gap-3">
          <Button 
            className="w-full" 
            disabled={!isNextEnabled}
            onClick={() => onNavigate('SCR-0002-2')}
            icon={ChevronRight}
          >
            NEXT STEP
          </Button>
          
          <button 
            onClick={onSkip}
            className="w-full py-3 text-xs font-mono text-pink-600 border border-pink-200 rounded-lg hover:bg-pink-50 transition-colors flex items-center justify-center gap-2"
          >
            <Zap className="w-3 h-3" />
            SKIP TO COMPLETE (Inject Mock Data)
          </button>
        </div>
      </div>
    </div>
  );
};

// --- SCR-0002-2: Signup Info Page ---
const SignupInfoPage = ({ onNavigate, onSkip }: { onNavigate: (screen: Screen) => void, onSkip: () => void }) => {
  const [formData, setFormData] = useState({
    companyName: '',
    businessRegNo: '',
    representative: '',
    email: '',
    phone: '',
    location: ''
  });
  const [isOCRLoading, setIsOCRLoading] = useState(false);
  const [ocrError, setOCRError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input so same file can be selected again if needed
    e.target.value = '';

    setIsOCRLoading(true);
    setOCRError(null);

    try {
      const result = await GeminiService.extractBusinessInfo(file);
      setFormData(prev => ({
        ...prev,
        companyName: result.companyName || '',
        businessRegNo: result.businessRegNo || '',
        representative: result.representativeName || ''
      }));
    } catch (err: any) {
      console.error(err);
      setOCRError(err.message || "Failed to extract information.");
    } finally {
      setIsOCRLoading(false);
    }
  };

  const handleNext = () => {
    // Navigate to Approval Pending
    onNavigate('SCR-0003-1'); 
  };

  const handleManualEntry = () => {
    setOCRError(null);
    // Optionally focus the first field here
  };

  return (
    <div className="min-h-screen bg-fmax-bg flex flex-col items-center pt-10 pb-20 px-4">
      {/* Stepper Header */}
      <div className="w-full max-w-[800px] mb-10">
        <div className="flex justify-between items-center mb-2">
           <h2 className="text-2xl font-bold text-fmax-text-main">Company Information</h2>
           <span className="text-sm text-fmax-text-sub">Step 2 of 4</span>
        </div>
        <div className="h-1.5 w-full bg-fmax-border rounded-full overflow-hidden flex">
          <div className="w-1/2 h-full bg-fmax-primary"></div>
          <div className="w-1/2 h-full bg-transparent"></div>
        </div>
        <div className="flex justify-between mt-2 text-xs font-medium text-fmax-text-sub">
          <span className="text-fmax-primary">Terms</span>
          <span className="text-fmax-primary">Info</span>
          <span>Review</span>
          <span>Done</span>
        </div>
      </div>

      <div className="w-full max-w-[800px] grid lg:grid-cols-3 gap-8">
        {/* Left Column: OCR / Identity Section */}
        <div className="lg:col-span-1 space-y-6">
          <div className="space-y-2">
            <h3 className="text-lg font-bold text-fmax-text-main flex items-center gap-2">
              <ScanEye className="w-5 h-5 text-fmax-primary" />
              Identity Verification
            </h3>
            <p className="text-sm text-fmax-text-sub">
              Upload your Business Registration Certificate for auto-filling.
            </p>
          </div>

          <div 
            className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center transition-all cursor-pointer bg-white group
              ${ocrError ? 'border-red-300 bg-red-50/50' : 'border-fmax-border hover:border-fmax-primary/50 hover:bg-fmax-surface'}
            `}
            onClick={() => !isOCRLoading && fileInputRef.current?.click()}
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/*"
              onChange={handleFileChange}
            />
            {isOCRLoading ? (
              <div className="flex flex-col items-center animate-pulse">
                <Loader2 className="w-8 h-8 text-fmax-primary animate-spin mb-3" />
                <span className="text-sm font-medium text-fmax-primary">Gemini AI Analyzing...</span>
              </div>
            ) : (
              <>
                <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 transition-colors ${ocrError ? 'bg-red-100' : 'bg-fmax-surface group-hover:bg-white'}`}>
                  {ocrError ? <AlertCircle className="w-6 h-6 text-red-500" /> : <Upload className="w-6 h-6 text-fmax-text-sub group-hover:text-fmax-primary" />}
                </div>
                <span className={`text-sm font-medium ${ocrError ? 'text-red-600' : 'text-fmax-text-main'}`}>
                  {ocrError ? 'Upload Failed' : 'Click to Upload'}
                </span>
                <span className="text-xs text-fmax-text-sub mt-1">JPG, PNG up to 5MB</span>
              </>
            )}
          </div>
          
          {ocrError && (
            <div className="p-4 bg-red-50 border border-red-100 rounded-lg space-y-3 animate-in fade-in slide-in-from-top-1">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                <div>
                  <h5 className="text-sm font-bold text-red-800">Analysis Failed</h5>
                  <p className="text-xs text-red-600 mt-1 leading-snug">{ocrError}</p>
                </div>
              </div>
              <div className="flex gap-3 pl-7">
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center text-xs font-semibold text-fmax-primary hover:text-primaryHover bg-white px-3 py-1.5 rounded border border-fmax-border hover:border-fmax-primary transition-colors"
                >
                  <RefreshCw className="w-3 h-3 mr-1.5" />
                  Try Again
                </button>
                <button 
                  onClick={handleManualEntry}
                  className="flex items-center text-xs font-semibold text-fmax-text-sub hover:text-fmax-text-main bg-white px-3 py-1.5 rounded border border-fmax-border hover:bg-gray-50 transition-colors"
                >
                  <Keyboard className="w-3 h-3 mr-1.5" />
                  Enter Manually
                </button>
              </div>
            </div>
          )}

          {!ocrError && (
            <div className="p-4 bg-blue-50 border border-blue-100 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-blue-700">AI POWERED</span>
              </div>
              <p className="text-xs text-blue-600 leading-relaxed">
                We use Gemini 3.0 Pro to extract your details securely. No manual typing required.
              </p>
            </div>
          )}
        </div>

        {/* Right Column: Form Fields */}
        <div className="lg:col-span-2 space-y-8">
          <Card>
            <h4 className="text-sm font-bold text-fmax-text-sub uppercase tracking-wider mb-6 border-b border-fmax-border pb-2">Business Details</h4>
            <div className="space-y-5">
              <Input 
                label="Company Name" 
                placeholder="Ex. Best Export Motors" 
                value={formData.companyName}
                onChange={(e) => setFormData({...formData, companyName: e.target.value})}
                icon={Building}
                helperText="Auto-filled from registration document"
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Input 
                  label="Business Reg. No" 
                  placeholder="000-00-00000" 
                  value={formData.businessRegNo}
                  onChange={(e) => setFormData({...formData, businessRegNo: e.target.value})}
                  icon={FileText}
                />
                <Input 
                  label="Representative" 
                  placeholder="Full Name" 
                  value={formData.representative}
                  onChange={(e) => setFormData({...formData, representative: e.target.value})}
                  icon={User}
                />
              </div>
            </div>
          </Card>

          <Card>
            <h4 className="text-sm font-bold text-fmax-text-sub uppercase tracking-wider mb-6 border-b border-fmax-border pb-2">Account & Location</h4>
            <div className="space-y-5">
              <Input 
                label="Email Address (ID)" 
                type="email" 
                placeholder="dealer@example.com" 
                value={formData.email}
                onChange={(e) => setFormData({...formData, email: e.target.value})}
                icon={Mail}
              />
              <Input 
                label="Location (City/District)" 
                placeholder="Incheon / Yeonsu-gu" 
                value={formData.location}
                onChange={(e) => setFormData({...formData, location: e.target.value})}
                icon={MapPin}
              />
              <div className="pt-2">
                 <Button className="w-full" onClick={handleNext} icon={ChevronRight}>
                   Submit Application
                 </Button>
              </div>
            </div>
          </Card>
          
          <div className="text-center">
            <button 
              onClick={onSkip}
              className="text-xs font-mono text-pink-600 hover:text-pink-700 underline flex items-center justify-center gap-1 mx-auto"
            >
              <Zap className="w-3 h-3" />
              SKIP VALIDATION (DEV MODE)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- SCR-0003: Approval Status Page ---
const ApprovalStatusPage = ({ status, onNavigate }: { status: 'pending' | 'complete', onNavigate: (screen: Screen) => void }) => {
  // Simulate polling/websocket update
  const [currentStatus, setCurrentStatus] = useState(status);
  
  useEffect(() => {
    if (status === 'pending') {
      const timer = setTimeout(() => {
        setCurrentStatus('complete');
      }, 3000); // Simulate 3s delay for approval
      return () => clearTimeout(timer);
    }
  }, [status]);

  if (currentStatus === 'pending') {
    return (
      <div className="min-h-screen bg-fmax-bg flex flex-col items-center justify-center p-4 text-center">
        <div className="relative w-24 h-24 mb-8">
          <div className="absolute inset-0 bg-fmax-primary/20 rounded-full animate-ping"></div>
          <div className="relative bg-white p-6 rounded-full shadow-xl border border-fmax-border z-10">
            <Loader2 className="w-12 h-12 text-fmax-primary animate-spin" />
          </div>
        </div>
        <h2 className="text-2xl font-bold text-fmax-text-main mb-3">Reviewing Application</h2>
        <p className="text-fmax-text-sub max-w-md mx-auto leading-relaxed">
          Our team is verifying your business documents.<br/>
          This usually takes less than 24 hours. You will receive an email notification.
        </p>
        <div className="mt-8 p-4 bg-fmax-surface rounded-lg border border-fmax-border inline-flex items-center gap-3">
           <ShieldCheck className="w-5 h-5 text-fmax-success" />
           <span className="text-sm font-medium text-fmax-text-main">Automated Check in Progress...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-fmax-bg flex flex-col items-center justify-center p-4 text-center">
      <div className="w-24 h-24 bg-green-50 rounded-full flex items-center justify-center mb-8 border border-green-100 shadow-lg animate-[bounce_1s_ease-out]">
        <Check className="w-12 h-12 text-green-600" strokeWidth={3} />
      </div>
      <Badge>Verification Complete</Badge>
      <h2 className="text-3xl font-bold text-fmax-text-main mt-6 mb-3">Welcome to ForwardMax!</h2>
      <p className="text-fmax-text-sub max-w-md mx-auto leading-relaxed mb-10">
        Your dealer account has been fully approved. You can now access the global bidding network and start listing vehicles.
      </p>
      
      <div className="flex flex-col sm:flex-row gap-4">
        <Button onClick={() => onNavigate('SCR-0200')} icon={ArrowRight} className="shadow-xl shadow-fmax-primary/30">
          Register First Vehicle
        </Button>
        <Button variant="outline" onClick={() => onNavigate('SCR-0100')}>
          Go to Dashboard
        </Button>
      </div>
    </div>
  );
};

// 2. SCR-0000 Landing Page (Existing)
const LandingPage = ({ onNavigate }: { onNavigate: (screen: Screen) => void }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navItems = [
    { label: "매물등록", href: "#register" },
    { label: "검차", href: "#inspection" },
    { label: "거래", href: "#trade" },
    { label: "진행상황", href: "#status" },
  ];

  const features = [
    {
      icon: Percent,
      title: "9.09% 부가세 환급 최적화",
      desc: "복잡한 서류 작업 없이 수출 이행 신고와 동시에 환급액을 자동 계산하고 신청을 대행합니다."
    },
    {
      icon: ScanEye,
      title: "Gemini AI 기반 자동 검차",
      desc: "등록증과 차량 사진을 업로드하면 AI가 사고 이력, 옵션, 외판 상태를 분석하여 리포트를 생성합니다."
    },
    {
      icon: Gavel,
      title: "글로벌 바이어 실시간 경매",
      desc: "요르단, 리비아, 중앙아시아 등 500+ 검증된 바이어가 참여하는 실시간 입찰 시스템입니다."
    },
    {
      icon: Container,
      title: "투명한 정산 및 탁송 관제",
      desc: "차량 탁송부터 쇼링, 선적까지의 물류 과정과 정산 내역을 실시간으로 추적할 수 있습니다."
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-primary overflow-x-hidden font-sans">
      {/* Global Header */}
      <nav className="border-b border-border bg-white/90 backdrop-blur-md sticky top-0 z-50 h-16 flex items-center">
        <div className="max-w-7xl mx-auto px-4 w-full flex justify-between items-center">
          {/* Logo */}
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => window.location.reload()}>
            <div className="w-8 h-8 bg-primary flex items-center justify-center">
              <span className="font-bold text-white text-xl leading-none">F</span>
            </div>
            <span className="font-bold text-xl tracking-tighter text-text-primary">ForwardMax</span>
          </div>
          
          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-1">
            {navItems.map((item) => (
              <a 
                key={item.label}
                href={item.href} 
                className="px-4 py-2 text-sm font-semibold text-text-secondary hover:text-primary transition-colors uppercase tracking-tight"
              >
                {item.label}
              </a>
            ))}
          </div>

          {/* Auth Button */}
          <div className="hidden md:flex items-center gap-4">
             <button 
                onClick={() => onNavigate('SCR-0001')}
                className="text-sm font-bold text-primary hover:text-primaryHover"
             >
               LOG IN
             </button>
             <Button onClick={() => onNavigate('SCR-0001')} className="py-2 px-4 text-sm">
               GET STARTED
             </Button>
          </div>

          {/* Mobile Menu Toggle */}
          <div className="md:hidden">
            <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="text-text-primary p-2">
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-grow flex flex-col">
        <section className="relative py-20 lg:py-32 overflow-hidden border-b border-border">
          <div className="max-w-7xl mx-auto px-4 w-full relative z-10">
            <div className="grid lg:grid-cols-2 gap-16 items-center">
              
              {/* Left Content */}
              <div className="max-w-2xl">
                <Badge>B2B EXPORT PLATFORM v2.9</Badge>
                <h1 className="mt-8 text-6xl md:text-7xl font-black tracking-tighter leading-[0.9] text-text-primary">
                  MAXIMIZE <br/>
                  YOUR EXPORT <br/>
                  <span className="text-primary">PROFIT</span>
                </h1>
                <p className="mt-8 text-lg md:text-xl text-text-secondary font-medium leading-relaxed max-w-lg break-keep">
                  국내 최고의 중고차 수출 통합 관제 시스템.<br/>
                  복잡한 절차는 AI와 자동화에 맡기고,<br/>
                  딜러님은 이제 <strong>실행이 아닌 확인</strong>만 하세요.
                </p>
                
                <div className="mt-10 flex flex-wrap gap-4">
                  <Button onClick={() => onNavigate('SCR-0001')} icon={ArrowRight} className="h-14 px-8 text-lg">
                    GET STARTED
                  </Button>
                  <Button variant="outline" onClick={() => onNavigate('SCR-0001')} className="h-14 px-8 text-lg">
                    VIEW DEMO
                  </Button>
                </div>

                <div className="mt-12 flex items-center gap-8 border-t border-border pt-8">
                   <div>
                      <div className="text-3xl font-black text-text-primary">2.5K+</div>
                      <div className="text-xs font-semibold text-text-muted uppercase">Active Dealers</div>
                   </div>
                   <div className="w-px h-10 bg-border"></div>
                   <div>
                      <div className="text-3xl font-black text-text-primary">$45M</div>
                      <div className="text-xs font-semibold text-text-muted uppercase">Monthly Volume</div>
                   </div>
                </div>
              </div>

              {/* Right Content - Abstract Visual */}
              <div className="relative hidden lg:block h-full min-h-[500px]">
                {/* 3D Wireframe Representation */}
                <div className="absolute inset-0 bg-surface border border-border transform rotate-3 translate-x-8 translate-y-8 z-0"></div>
                <div className="absolute inset-0 bg-white border border-border shadow-2xl z-10 flex flex-col">
                   <div className="h-12 border-b border-border flex items-center px-6 justify-between bg-surface/50">
                      <div className="flex gap-2">
                         <div className="w-3 h-3 rounded-full bg-border"></div>
                         <div className="w-3 h-3 rounded-full bg-border"></div>
                      </div>
                      <div className="text-xs font-mono text-text-muted">DASHBOARD_PREVIEW.JSX</div>
                   </div>
                   <div className="flex-1 p-8 relative overflow-hidden">
                      {/* Abstract Car Shape */}
                      <div className="absolute right-[-100px] top-[20%] w-[500px] h-[300px] border-4 border-primary/10 rounded-full blur-3xl"></div>
                      <div className="relative z-10 space-y-6">
                         {/* Card 1 */}
                         <div className="bg-surface p-4 border-l-4 border-primary shadow-sm">
                            <div className="text-xs font-bold text-primary mb-1">INSPECTION COMPLETE</div>
                            <div className="text-lg font-bold">Hyundai Santa Fe TM</div>
                            <div className="flex justify-between mt-2 text-sm text-text-secondary">
                               <span>VIN: KM8...9281</span>
                               <span className="font-mono">$24,500</span>
                            </div>
                         </div>
                         {/* Card 2 */}
                         <div className="bg-surface p-4 border-l-4 border-accent shadow-sm opacity-80">
                            <div className="text-xs font-bold text-accent mb-1">BIDDING ACTIVE</div>
                            <div className="text-lg font-bold">Kia Sorento MQ4</div>
                            <div className="flex justify-between mt-2 text-sm text-text-secondary">
                               <span>5 Bids Received</span>
                               <span className="font-mono text-primary animate-pulse">Live</span>
                            </div>
                         </div>
                         {/* Stats */}
                         <div className="grid grid-cols-2 gap-4 mt-8">
                            <div className="p-4 bg-primary text-white">
                               <div className="text-2xl font-black">98.5%</div>
                               <div className="text-xs opacity-80">Success Rate</div>
                            </div>
                            <div className="p-4 bg-gray-900 text-white">
                               <div className="text-2xl font-black">48h</div>
                               <div className="text-xs opacity-80">Avg. Settlement</div>
                            </div>
                         </div>
                      </div>
                   </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Value Proposition Grid */}
        <section className="py-24 bg-surface">
          <div className="max-w-7xl mx-auto px-4">
             <div className="mb-12">
               <h2 className="text-sm font-bold text-primary tracking-widest uppercase mb-2">Why ForwardMax?</h2>
               <h3 className="text-3xl font-bold text-text-primary">Optimized for Professional Dealers</h3>
             </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 bg-border/0">
              {features.map((feature, idx) => (
                <div key={idx} className="bg-white p-8 border border-border hover:shadow-lg transition-all group h-full">
                  <div className="w-12 h-12 bg-primary/5 text-primary flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-white transition-colors">
                    <feature.icon className="w-6 h-6" strokeWidth={1.5} />
                  </div>
                  <h3 className="text-lg font-bold mb-3 text-text-primary leading-tight">{feature.title}</h3>
                  <p className="text-sm text-text-secondary leading-relaxed break-keep">
                    {feature.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-white py-12">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-text-primary flex items-center justify-center text-white font-bold text-xs">F</div>
            <span className="font-bold text-lg text-text-primary tracking-tight">ForwardMax</span>
          </div>
          <div className="text-sm text-text-secondary">
            &copy; 2025 ForwardMax Inc. All rights reserved.
          </div>
          <div className="flex gap-6 text-sm font-medium text-text-secondary">
             <a href="#" className="hover:text-primary">Privacy</a>
             <a href="#" className="hover:text-primary">Terms</a>
             <a href="#" className="hover:text-primary">Support</a>
          </div>
        </div>
      </footer>
    </div>
  );
};

// 3. Placeholder for Future Screens
const PlaceholderScreen = ({ title, screenId, onBack }: { title: string, screenId: string, onBack: () => void }) => (
  <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
    <div className="text-center space-y-4">
      <div className="w-16 h-16 bg-surface border border-border flex items-center justify-center mx-auto mb-4 shadow-sm">
        <LayoutDashboard className="w-8 h-8 text-primary" />
      </div>
      <h1 className="text-2xl font-bold text-text-primary">{title}</h1>
      <p className="text-text-secondary font-mono text-sm bg-surface px-4 py-2 border border-border">
        Current View: {screenId}
      </p>
      <p className="text-text-muted max-w-md mx-auto">
        This screen is currently under construction. Please use the navigation or dev tools to move around.
      </p>
      <Button variant="outline" onClick={onBack}>Go Back</Button>
    </div>
  </div>
);

// --- Main App Controller ---

const App = () => {
  const [currentScreen, setCurrentScreen] = useState<Screen>(INITIAL_STATE.currentScreen);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // DIR-01: SKIP logic wrapper
  const handleDevSkip = () => {
    const mockData = MockDataService.injectMasterSchema();
    setIsAuthenticated(true);
    // Directly go to completion for flow smoothness
    setCurrentScreen('SCR-0003-2'); 
    console.log("Mock User Logged In:", mockData.user.displayName);
  };
  
  // Login handler
  const handleLogin = () => {
    setIsAuthenticated(true);
    setCurrentScreen('SCR-0100');
  }

  const renderScreen = () => {
    switch (currentScreen) {
      case 'SCR-0000':
        return <LandingPage onNavigate={setCurrentScreen} />;
      case 'SCR-0001':
        return <LoginPage onNavigate={setCurrentScreen} onLogin={handleLogin} />;
      case 'SCR-0002':
      case 'SCR-0002-1':
        return <SignupTermsPage onNavigate={setCurrentScreen} onSkip={handleDevSkip} />;
      case 'SCR-0002-2':
        return <SignupInfoPage onNavigate={setCurrentScreen} onSkip={handleDevSkip} />;
      case 'SCR-0003-1':
        return <ApprovalStatusPage status="pending" onNavigate={setCurrentScreen} />;
      case 'SCR-0003-2':
        return <ApprovalStatusPage status="complete" onNavigate={setCurrentScreen} />;
      case 'SCR-0100':
        return <PlaceholderScreen title="Dealer Dashboard" screenId="SCR-0100" onBack={() => setCurrentScreen('SCR-0000')} />;
      case 'SCR-0200':
        return <PlaceholderScreen title="Register Vehicle" screenId="SCR-0200" onBack={() => setCurrentScreen('SCR-0100')} />;
      default:
        return <LandingPage onNavigate={setCurrentScreen} />;
    }
  };

  return (
    <>
      {renderScreen()}
      
      {/* DIR-01: Global SKIP/DEV Button (Only visible on Landing for quick access) */}
      {currentScreen === 'SCR-0000' && (
        <div className="fixed bottom-6 right-6 z-[100]">
          <button 
            onClick={handleDevSkip}
            className="group flex items-center gap-2 px-4 py-2 bg-pink-600 hover:bg-pink-700 text-white text-xs font-mono font-bold shadow-lg transition-all hover:scale-105 opacity-80 hover:opacity-100 rounded-full"
          >
            <Zap className="w-3 h-3 group-hover:text-yellow-300 transition-colors" />
            [DEV: SKIP TO COMPLETE]
          </button>
        </div>
      )}
    </>
  );
};

const root = createRoot(document.getElementById("root")!);
root.render(<App />);
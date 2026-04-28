// @ts-ignore
import axios from 'axios';

const API_BASE_URL = import.meta.env.PROD ? '' : (import.meta.env.VITE_API_URL || 'http://localhost:8000');

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Auto-login to get a JWT token since there's no login UI yet
export const ensureAuthenticated = async () => {
  if (!localStorage.getItem('token')) {
    try {
      const formData = new FormData();
      formData.append('username', import.meta.env.VITE_DEMO_USER || 'demo_user');
      formData.append('password', import.meta.env.VITE_DEMO_PASS || 'demo_password');
      const response = await axios.post(`${API_BASE_URL}/token`, formData);
      localStorage.setItem('token', response.data.access_token);
    } catch (e) {
      console.error('Failed to get auth token', e);
    }
  }
};

// Add auth token to requests if available
api.interceptors.request.use(async (config) => {
  await ensureAuthenticated();
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle expired tokens automatically
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response && error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      localStorage.removeItem('token'); // clear expired token
      await ensureAuthenticated(); // fetch new token
      
      const newToken = localStorage.getItem('token');
      if (newToken) {
        if (originalRequest.data instanceof FormData) {
          // FormData cannot be safely retried because the stream is already consumed by the browser.
          // The new token is saved, so the next click will succeed.
          return Promise.reject(new Error("Session securely refreshed! Please click the button again."));
        }
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest); // retry the request
      }
    }
    return Promise.reject(error);
  }
);

export interface ScanResult {
  representation: Record<string, any>;
  label_bias: Record<string, any>;
  proxy_detection: Record<string, any>;
  health_score: number;
}

export interface MetricResult {
  name: string;
  value: number;
  threshold: number;
  passed: boolean;
  [key: string]: any;
}

export interface AuditReport {
  audit_id?: string;
  attribute: string;
  privileged_group: any;
  unprivileged_group: any;
  passed: boolean;
  metrics: MetricResult[];
}

export const runScan = async (file: File, sensitiveCols: string[], labelCol?: string): Promise<ScanResult> => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('sensitive_cols', sensitiveCols.join(','));
  if (labelCol) formData.append('label_col', labelCol);

  const response = await api.post<ScanResult>('/scan', formData);
  return response.data;
};

export const runAudit = async (
  file: File, 
  modelFile: File, 
  yTrueCol: string, 
  sensitiveCols: string[]
): Promise<AuditReport[]> => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('model_file', modelFile);
  formData.append('y_true_col', yTrueCol);
  formData.append('sensitive_cols', sensitiveCols.join(','));

  const response = await api.post<AuditReport[]>('/audit', formData);
  return response.data;
};

export const runMitigate = async (
  file: File, 
  modelFile: File, 
  yTrueCol: string, 
  sensitiveCols: string[],
  strategy: string
): Promise<{ before: AuditReport; after: AuditReport; strategy: string }> => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('model_file', modelFile);
  formData.append('y_true_col', yTrueCol);
  formData.append('sensitive_cols', sensitiveCols.join(','));
  formData.append('strategy_name', strategy);

  const response = await api.post('/mitigate', formData);
  return response.data;
};

export const getReport = async (auditId: string, format: 'html' | 'pdf' = 'html') => {
  const response = await api.get(`/report/${auditId}`, {
    params: { format },
    responseType: 'blob',
  });
  return response.data;
};

export const getExplanation = async (auditId: string): Promise<string> => {
  if (auditId === 'demo-id') {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve("## AI Executive Summary (Demo Mode)\n\nAnalysis of the provided dataset demonstrates significant **Demographic Parity Differences** across protected groups. Specifically, there is a disproportionate positive rate in risk assessments indicating systemic historical bias encoded in the features.\n\n### Key Findings\n- **Representation Gap:** Certain demographics are severely underrepresented in the training data.\n- **Proxy Features Detected:** Features such as 'priors_count' act as strong proxies for protected attributes, leaking bias into the model.\n\n### Recommended Action\nUse the **Reweigher** strategy before training to balance the sample weights, or apply **Threshold Calibration** post-processing to equalize the true positive rates across all groups.");
      }, 1500); // simulate network delay
    });
  }
  const response = await api.post<{ explanation: string }>(`/explain/${auditId}`);
  return response.data.explanation;
};

export default api;

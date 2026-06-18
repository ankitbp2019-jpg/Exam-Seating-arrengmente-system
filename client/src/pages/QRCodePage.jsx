import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import { getExamPlan } from '../api/examPlanner.api';

const QRCodePage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { getAuthHeaders } = useAuth();
  const { addToast } = useToast();
  
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qrSize, setQrSize] = useState(300);
  const planId = searchParams.get('plan');

  useEffect(() => {
    const loadPlan = async () => {
      if (!planId) {
        addToast('No plan selected. Redirecting to dashboard...', 'error');
        setTimeout(() => navigate('/dashboard'), 2000);
        return;
      }

      try {
        setLoading(true);
        const response = await getExamPlan(planId);
        if (response.success && response.data?.plan) {
          setPlan(response.data.plan);
        } else {
          throw new Error('Plan not found');
        }
      } catch (error) {
        console.error('Error loading plan:', error);
        addToast('Failed to load plan: ' + (error.message || 'Unknown error'), 'error');
        setTimeout(() => navigate('/dashboard'), 2000);
      } finally {
        setLoading(false);
      }
    };

    loadPlan();
  }, [planId, navigate, addToast]);

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      addToast('Please allow popups to print QR code', 'error');
      return;
    }

    const lookupUrl = `${window.location.origin}/seating-lookup`;
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(lookupUrl)}`;

    const planDetailsHTML = plan ? `
      <div class="plan-details">
        <p><strong>Plan Name:</strong> ${plan.name || 'Exam Plan'}</p>
        <p><strong>Academic Year:</strong> ${plan.academicYear || 'N/A'}</p>
        <p><strong>Exam Center:</strong> ${plan.examCenter || 'N/A'}</p>
        <p><strong>Exam Type:</strong> ${plan.examType || 'N/A'}</p>
        <p><strong>Status:</strong> ${plan.status || 'Draft'}</p>
        <p><strong>Branches:</strong> ${plan.branchGroups?.map(b => b.branchCode).join(', ') || 'N/A'}</p>
        <p><strong>Total Scheduled Dates:</strong> ${plan.scheduledDates?.length || 0}</p>
      </div>
    ` : '';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>QR Code - Seating Lookup</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: Arial, sans-serif;
            padding: 20px;
            background: #f5f5f5;
          }
          .print-container {
            background: white;
            padding: 40px;
            border-radius: 8px;
            max-width: 600px;
            margin: 0 auto;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
            border-bottom: 2px solid #007bff;
            padding-bottom: 20px;
          }
          .header h1 {
            color: #333;
            font-size: 28px;
            margin-bottom: 5px;
          }
          .header p {
            color: #666;
            font-size: 14px;
          }
          .qr-section {
            text-align: center;
            margin: 30px 0;
          }
          .qr-code {
            display: inline-block;
            padding: 20px;
            background: white;
            border: 3px solid #ddd;
            border-radius: 8px;
            margin-bottom: 20px;
          }
          .qr-code img {
            width: 350px;
            height: 350px;
            image-rendering: pixelated;
          }
          .qr-instructions {
            background: #e7f3ff;
            padding: 15px;
            border-left: 4px solid #007bff;
            margin-top: 20px;
            text-align: left;
            font-size: 13px;
            color: #333;
          }
          .plan-details {
            background: #f9f9f9;
            padding: 20px;
            border-radius: 6px;
            margin-top: 30px;
            border-top: 2px solid #007bff;
            padding-top: 20px;
          }
          .plan-details p {
            margin: 10px 0;
            font-size: 14px;
            color: #555;
          }
          .plan-details strong {
            color: #333;
            min-width: 150px;
            display: inline-block;
          }
          .footer {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
            font-size: 12px;
            color: #999;
            text-align: center;
          }
          @media print {
            body { background: white; }
            .print-container { box-shadow: none; }
          }
        </style>
      </head>
      <body>
        <div class="print-container">
          <div class="header">
            <h1>📱 Seating Arrangement Lookup</h1>
            <p>Exam Hall Seating Information</p>
          </div>

          <div class="qr-section">
            <div class="qr-code">
              <img src="${qrCodeUrl}" alt="QR Code for Seating Lookup" />
            </div>
            <div class="qr-instructions">
              <strong>Instructions:</strong>
              <ul style="margin: 10px 0 0 20px;">
                <li>Scan this QR code with your mobile phone</li>
                <li>You will be directed to the seating lookup page</li>
                <li>Enter your enrollment number to find your seating arrangement</li>
                <li>Display the seating information to the invigilator</li>
              </ul>
            </div>
          </div>

          ${planDetailsHTML}

          <div class="footer">
            <p>Generated on: ${new Date().toLocaleString('en-IN')}</p>
            <p>Print this page and display it at the entrance or inside exam hall</p>
          </div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
              window.close();
            }, 500);
          };
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
    addToast('Print dialog opened...', 'success');
  };

  const handleDownload = () => {
    const lookupUrl = `${window.location.origin}/seating-lookup`;
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(lookupUrl)}`;
    
    const link = document.createElement('a');
    link.href = qrCodeUrl;
    link.download = `qr-code-seating-${plan?._id || 'lookup'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addToast('QR Code downloaded successfully!', 'success');
  };

  if (loading) {
    return (
      <div className="qr-page">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading seating plan...</p>
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="qr-page">
        <div className="error-container">
          <p>❌ Failed to load plan. Redirecting to dashboard...</p>
        </div>
      </div>
    );
  }

  const lookupUrl = `${window.location.origin}/seating-lookup`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${qrSize}x${qrSize}&data=${encodeURIComponent(lookupUrl)}`;

  return (
    <div className="qr-page">
      <div className="qr-container">
        {/* Header */}
        <div className="qr-header">
          <h1>📱 QR Code - Seating Arrangement Lookup</h1>
          <p>Plan: {plan.name || 'Exam Plan'}</p>
        </div>

        {/* Main Content Grid */}
        <div className="qr-content-grid">
          {/* QR Code Section */}
          <div className="qr-code-section">
            <div className="qr-display-box">
              <img 
                src={qrCodeUrl} 
                alt="QR Code for Seating Lookup"
                className="qr-image"
              />
              <p className="qr-label">Scan to lookup seating arrangement</p>
            </div>

            {/* QR Size Slider */}
            <div className="qr-size-control">
              <label>QR Code Size:</label>
              <input 
                type="range" 
                min="150" 
                max="500" 
                step="50" 
                value={qrSize}
                onChange={(e) => setQrSize(parseInt(e.target.value))}
                className="size-slider"
              />
              <span>{qrSize}px</span>
            </div>

            {/* Instructions */}
            <div className="qr-instructions-box">
              <h3>📋 How to Use</h3>
              <ol>
                <li>Students scan this QR code</li>
                <li>Enter their enrollment number</li>
                <li>View their seating arrangement</li>
                <li>Show to invigilator for verification</li>
              </ol>
            </div>
          </div>

          {/* Plan Details Section */}
          <div className="plan-details-section">
            <h2>Exam Plan Details</h2>
            
            <div className="details-card">
              <div className="detail-row">
                <span className="label">Plan Name:</span>
                <span className="value">{plan.name || 'Exam Plan'}</span>
              </div>
              
              <div className="detail-row">
                <span className="label">Academic Year:</span>
                <span className="value">{plan.academicYear || 'N/A'}</span>
              </div>
              
              <div className="detail-row">
                <span className="label">Exam Center:</span>
                <span className="value">{plan.examCenter || 'N/A'}</span>
              </div>

              <div className="detail-row">
                <span className="label">Exam Type:</span>
                <span className="value">{plan.examType || 'N/A'}</span>
              </div>

              <div className="detail-row">
                <span className="label">Status:</span>
                <span className={`value status-badge ${plan.status || 'draft'}`}>
                  {plan.status === 'completed' ? '✅ Completed' : plan.status === 'confirmed' ? '✔️ Confirmed' : '📝 Draft'}
                </span>
              </div>

              <div className="detail-row">
                <span className="label">Branches:</span>
                <span className="value">
                  {plan.branchGroups?.map(b => b.branchCode).join(', ') || 'N/A'}
                </span>
              </div>

              <div className="detail-row">
                <span className="label">Scheduled Dates:</span>
                <span className="value">
                  {plan.scheduledDates?.length || 0} date(s)
                </span>
              </div>

              {plan.scheduledDates && plan.scheduledDates.length > 0 && (
                <div className="detail-row full-width">
                  <span className="label">Exam Dates:</span>
                  <div className="dates-list">
                    {plan.scheduledDates.map((date, idx) => (
                      <span key={idx} className="date-badge">
                        {date.date || date}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="qr-actions">
          <button onClick={handlePrint} className="btn-primary">
            🖨️ Print QR Code
          </button>
          <button onClick={handleDownload} className="btn-secondary">
            ⬇️ Download QR Code
          </button>
          <button onClick={() => navigate('/dashboard')} className="btn-outline">
            ← Back to Dashboard
          </button>
        </div>
      </div>

      <style>{`
        .qr-page {
          min-height: 100vh;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          padding: 20px;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }

        .qr-container {
          max-width: 1000px;
          margin: 0 auto;
          background: white;
          border-radius: 12px;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
          overflow: hidden;
        }

        .qr-header {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 40px;
          text-align: center;
        }

        .qr-header h1 {
          font-size: 32px;
          margin-bottom: 10px;
        }

        .qr-header p {
          font-size: 16px;
          opacity: 0.9;
        }

        .qr-content-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 40px;
          padding: 40px;
        }

        .qr-code-section {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
        }

        .qr-display-box {
          background: #f8f9fa;
          padding: 30px;
          border-radius: 10px;
          border: 3px solid #e9ecef;
          text-align: center;
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }

        .qr-image {
          width: ${qrSize}px;
          height: ${qrSize}px;
          image-rendering: pixelated;
          margin-bottom: 15px;
        }

        .qr-label {
          color: #666;
          font-size: 14px;
          margin: 0;
        }

        .qr-size-control {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 15px;
          background: #f8f9fa;
          border-radius: 8px;
        }

        .qr-size-control label {
          font-weight: 600;
          color: #333;
          min-width: 100px;
        }

        .size-slider {
          flex: 1;
          height: 6px;
          border-radius: 3px;
          background: #ddd;
          outline: none;
          -webkit-appearance: none;
        }

        .size-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #667eea;
          cursor: pointer;
          box-shadow: 0 2px 5px rgba(102, 126, 234, 0.4);
        }

        .size-slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #667eea;
          cursor: pointer;
          border: none;
          box-shadow: 0 2px 5px rgba(102, 126, 234, 0.4);
        }

        .qr-size-control span {
          min-width: 50px;
          text-align: center;
          font-weight: 600;
          color: #333;
        }

        .qr-instructions-box {
          width: 100%;
          background: #e7f3ff;
          padding: 20px;
          border-left: 4px solid #667eea;
          border-radius: 8px;
        }

        .qr-instructions-box h3 {
          color: #333;
          margin: 0 0 10px 0;
          font-size: 16px;
        }

        .qr-instructions-box ol {
          margin: 0;
          padding-left: 20px;
        }

        .qr-instructions-box li {
          color: #555;
          margin: 5px 0;
          font-size: 14px;
        }

        .plan-details-section {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .plan-details-section h2 {
          color: #333;
          font-size: 24px;
          margin: 0;
          border-bottom: 3px solid #667eea;
          padding-bottom: 10px;
        }

        .details-card {
          background: #f8f9fa;
          padding: 20px;
          border-radius: 10px;
          border: 1px solid #e9ecef;
        }

        .detail-row {
          display: flex;
          gap: 20px;
          padding: 12px 0;
          border-bottom: 1px solid #e9ecef;
          align-items: center;
        }

        .detail-row:last-child {
          border-bottom: none;
        }

        .detail-row.full-width {
          flex-direction: column;
          align-items: flex-start;
        }

        .detail-row .label {
          font-weight: 600;
          color: #555;
          min-width: 150px;
        }

        .detail-row .value {
          color: #333;
          flex: 1;
          word-break: break-word;
        }

        .status-badge {
          display: inline-block;
          padding: 4px 12px;
          border-radius: 20px;
          font-size: 13px;
          font-weight: 600;
        }

        .status-badge.completed {
          background: #d4edda;
          color: #155724;
        }

        .status-badge.confirmed {
          background: #cce5ff;
          color: #0056b3;
        }

        .status-badge.draft {
          background: #fff3cd;
          color: #856404;
        }

        .dates-list {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 10px;
        }

        .date-badge {
          display: inline-block;
          background: #667eea;
          color: white;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
        }

        .qr-actions {
          display: flex;
          gap: 15px;
          padding: 30px 40px;
          background: #f8f9fa;
          border-top: 1px solid #e9ecef;
          flex-wrap: wrap;
        }

        .btn-primary, .btn-secondary, .btn-outline {
          padding: 12px 28px;
          border: none;
          border-radius: 8px;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
        }

        .btn-primary {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          flex: 1;
          min-width: 200px;
        }

        .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 5px 15px rgba(102, 126, 234, 0.4);
        }

        .btn-secondary {
          background: #667eea;
          color: white;
          flex: 1;
          min-width: 200px;
        }

        .btn-secondary:hover {
          background: #5568d3;
          transform: translateY(-2px);
          box-shadow: 0 5px 15px rgba(102, 126, 234, 0.3);
        }

        .btn-outline {
          background: white;
          color: #667eea;
          border: 2px solid #667eea;
        }

        .btn-outline:hover {
          background: #f8f9fa;
        }

        .loading-container, .error-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 400px;
          background: white;
          border-radius: 12px;
          margin: 20px auto;
          max-width: 600px;
        }

        .spinner {
          width: 50px;
          height: 50px;
          border: 4px solid #f0f0f0;
          border-top: 4px solid #667eea;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin-bottom: 20px;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .loading-container p, .error-container p {
          color: #666;
          font-size: 16px;
        }

        @media (max-width: 768px) {
          .qr-content-grid {
            grid-template-columns: 1fr;
            gap: 30px;
            padding: 20px;
          }

          .qr-header {
            padding: 30px 20px;
          }

          .qr-header h1 {
            font-size: 24px;
          }

          .qr-actions {
            flex-direction: column;
            padding: 20px;
          }

          .btn-primary, .btn-secondary, .btn-outline {
            flex: 1;
            min-width: 100%;
          }

          .detail-row {
            flex-direction: column;
            align-items: flex-start;
          }
        }

        @media print {
          .qr-page {
            background: white;
            padding: 0;
          }

          .qr-container {
            box-shadow: none;
            border-radius: 0;
          }

          .qr-actions {
            display: none;
          }

          .qr-size-control {
            display: none;
          }
        }
      `}</style>
    </div>
  );
};

export default QRCodePage;

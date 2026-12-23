// @ts-nocheck
import React, { useEffect, useState } from "react";
import { useOutletContext, Link } from "react-router-dom";
import { ChevronDown, Check, XCircle, Download, Camera, UploadCloud, AlertCircle, Truck, FileMinus, CreditCard } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Image as BaseImage } from "@/components/ui/image";
import { useLocalization } from "@/lib/localization-context";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatVariantLabel } from "@/lib/product-pricing";
import Spinner from "@/components/store/Spinner";
import { toast } from "@/components/ui/use-toast";
import { orderPayment, termsSummaryEn } from "@/lib/order-payment";

/** @type {any} */
const Image = BaseImage;

const FULFILMENT_STEPS = ["Unconfirmed", "Picking", "Packed", "Shipped / Out for Delivery", "Delivered"];

// Colours of the "send a receipt" box: urgent (rejected / overdue), action needed, or not yet due
const TONES = {
  rose: { box: "bg-rose-50 border-rose-200", title: "text-rose-800", text: "text-rose-700", button: "bg-rose-500 hover:bg-rose-600" },
  amber: { box: "bg-amber-50 border-amber-200", title: "text-amber-800", text: "text-amber-700", button: "bg-amber-500 hover:bg-amber-600" },
  slate: { box: "bg-slate-50 border-slate-200", title: "text-slate-800", text: "text-slate-600", button: "bg-slate-700 hover:bg-slate-800" },
};

// The store logo (admin: Store → Logo image) as a PNG data URL for the PDFs; null if it can't be loaded
const loadLogo = async (/** @type {string} */ src) => {
  if (!src) return null;
  try {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d").drawImage(img, 0, 0);
    return { data: canvas.toDataURL("image/png"), ratio: img.naturalWidth / img.naturalHeight };
  } catch {
    return null;
  }
};

// Logo and company name at the top left, document type at the top right
const drawPdfHeader = (/** @type {any} */ doc, /** @type {any} */ logo, /** @type {string} */ docType) => {
  if (logo) {
    const h = 10;
    doc.addImage(logo.data, "PNG", 14, 11, Math.min(h * logo.ratio, 60), h, undefined, "FAST"); // FAST = compressed
    doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.text("NOIR MTD CO., LTD.", 14, 27);
  } else {
    doc.setFontSize(24); doc.setFont("helvetica", "bold"); doc.text("NOIR MTD CO., LTD.", 14, 22);
  }
  doc.setFontSize(10); doc.setFont("helvetica", "normal"); doc.setTextColor(100);
  doc.text(docType, 195, 22, { align: "right" });
};

const generateInvoicePDF = async (/** @type {any} */ order, /** @type {any} */ formatPrice, /** @type {string} */ logoSrc) => {
  // Deposit orders (release 12) count the verified deposit as paid
  const pay = orderPayment(order);
  const amountPaid = pay.paid;
  const amountDue = pay.due;

  const doc = new jsPDF();
  drawPdfHeader(doc, await loadLogo(logoSrc), "TAX INVOICE");
  
  doc.setTextColor(0);
  doc.text(`Invoice No: ${order.invoice_number || 'N/A'}`, 14, 34);
  doc.text(`Order Ref: MA-${order.id.slice(-8).toUpperCase()}`, 14, 40);
  doc.text(`Date: ${new Date(order.created_at).toLocaleDateString()}`, 14, 46);
  doc.text(`Payment: ${order.payment_method === 'qr' ? 'Bank Transfer' : 'Cash on Delivery'}`, 14, 52);
  if (pay.terms) doc.text(`Terms: ${termsSummaryEn(pay)}`, 14, 58);

  doc.setFont("helvetica", "bold"); doc.text("Billed To:", 120, 34);
  doc.setFont("helvetica", "normal");
  doc.text(order.shipping_address?.name || "N/A", 120, 40);
  doc.text(order.shipping_address?.phone || "N/A", 120, 46);
  doc.text(order.shipping_address?.address || "N/A", 120, 52);
  doc.text(`${order.shipping_address?.province || "N/A"}, Cambodia`, 120, 58);
  
  const tableData = order.items.map((/** @type {any} */ item) => [
    item.name, formatVariantLabel(item) || '-', item.quantity.toString(), formatPrice(item.price), formatPrice(item.price * item.quantity)
  ]);

  autoTable(doc, {
    startY: 70, head: [['Product', 'Variant', 'Qty', 'Unit Price', 'Total']], body: tableData, theme: 'plain',
    headStyles: { fillColor: [20, 20, 20], textColor: [255, 255, 255], fontStyle: 'bold' },
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 }, alternateRowStyles: { fillColor: [248, 248, 248] }
  });

  const finalY = (/** @type {any} */ (doc)).lastAutoTable.finalY + 12;
  
  // Promotions: the order discount comes off the subtotal before shipping and tax
  let y = finalY;
  doc.text(`Subtotal:`, 140, y); doc.text(formatPrice(order.subtotal || 0), 195, y, { align: "right" });
  if (Number(order.discount_total) > 0) {
    y += 8; doc.text(`Discount:`, 140, y); doc.text(`-${formatPrice(Number(order.discount_total))}`, 195, y, { align: "right" });
  }
  y += 8; doc.text(`Shipping:`, 140, y); doc.text(formatPrice(order.shipping_fee || 0), 195, y, { align: "right" });
  
  if (order.tax > 0) {
    y += 8; doc.text(`Tax:`, 140, y); doc.text(formatPrice(order.tax), 195, y, { align: "right" });
  }
  
  const totalY = y + 10;
  doc.setFont("helvetica", "bold");
  doc.text(`Grand Total:`, 140, totalY); doc.text(formatPrice(order.total), 195, totalY, { align: "right" });
  
  doc.text(`Amount Paid:`, 140, totalY + 10); doc.text(formatPrice(amountPaid), 195, totalY + 10, { align: "right" });
  doc.text(`Amount Due:`, 140, totalY + 18); doc.text(formatPrice(amountDue), 195, totalY + 18, { align: "right" });

  doc.save(`${order.invoice_number || 'Invoice'}.pdf`);
};

const generateCreditNotePDF = async (/** @type {any} */ order, /** @type {any} */ returnRecord, /** @type {any} */ formatPrice, /** @type {string} */ logoSrc) => {
  const item = order.items.find((/** @type {any} */ i) => i.id === returnRecord.order_item_id);
  const refundValue = item.price * returnRecord.quantity;

  const doc = new jsPDF();
  drawPdfHeader(doc, await loadLogo(logoSrc), "CREDIT NOTE");
  
  doc.setTextColor(0);
  doc.text(`Credit Note No: ${returnRecord.credit_note_number || 'N/A'}`, 14, 34);
  doc.text(`Original Invoice: ${order.invoice_number || 'N/A'}`, 14, 40);
  doc.text(`Date Issued: ${new Date(returnRecord.created_at).toLocaleDateString()}`, 14, 46);
  doc.text(`Reason: ${returnRecord.reason || 'Return processed'}`, 14, 52);
  
  doc.setFont("helvetica", "bold"); doc.text("Issued To:", 120, 34);
  doc.setFont("helvetica", "normal");
  doc.text(order.shipping_address?.name || "N/A", 120, 40);
  
  const tableData = [[
    item.name, formatVariantLabel(item) || '-', returnRecord.quantity.toString(), formatPrice(item.price), formatPrice(refundValue)
  ]];

  autoTable(doc, {
    startY: 65, head: [['Product Returned', 'Variant', 'Qty', 'Unit Price', 'Credit Amount']], body: tableData, theme: 'plain',
    headStyles: { fillColor: [20, 20, 20], textColor: [255, 255, 255], fontStyle: 'bold' },
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 }, alternateRowStyles: { fillColor: [248, 248, 248] }
  });

  const finalY = (/** @type {any} */ (doc)).lastAutoTable.finalY + 12;
  doc.setFont("helvetica", "bold");
  doc.text(`Total Credit / Refund Value:`, 110, finalY); doc.text(formatPrice(refundValue), 195, finalY, { align: "right" });

  doc.save(`${returnRecord.credit_note_number || 'Credit_Note'}.pdf`);
};

export default function AccountOrders() {
  const { user } = /** @type {any} */ (useOutletContext());
  const { formatPrice, t, setting } = /** @type {any} */ (useLocalization());
  // Order status values come from the database; their display text is editable (Customer account – Orders).
  const statusLabel = (/** @type {string} */ status) => ({
    "Unconfirmed": t("Unconfirmed", "មិនទាន់បញ្ជាក់", "account.orders.status_unconfirmed"),
    "Picking": t("Picking", "កំពុងរៀបចំ", "account.orders.status_picking"),
    "Packed": t("Packed", "បានវេចខ្ចប់", "account.orders.status_packed"),
    "Shipped / Out for Delivery": t("Shipped / Out for Delivery", "កំពុងដឹកជញ្ជូន", "account.orders.status_shipped"),
    "Delivered": t("Delivered", "បានដឹកដល់", "account.orders.status_delivered"),
    "Failed Delivery": t("Failed Delivery", "ការដឹកជញ្ជូនបរាជ័យ", "account.orders.status_failed_delivery"),
    "Cancelled": t("Cancelled", "បានលុបចោល", "account.orders.status_cancelled"),
  })[status] || status;
  const paymentLabel = (/** @type {string} */ status) => ({
    "Unpaid": t("Unpaid", "មិនទាន់បង់", "account.orders.pay_unpaid"),
    "Pending Verification": t("Pending Verification", "រង់ចាំការផ្ទៀងផ្ទាត់", "account.orders.pay_pending"),
    "Paid": t("Paid", "បានបង់", "account.orders.pay_paid"),
    "Deposit Paid": t("Deposit Paid", "បានបង់ប្រាក់កក់", "account.orders.pay_deposit_paid"),
    "Expired": t("Expired", "ផុតកំណត់", "account.orders.pay_expired"),
    "Failed": t("Failed", "បរាជ័យ", "account.orders.pay_failed"),
    "Refunded": t("Refunded", "បានសងប្រាក់វិញ", "account.orders.pay_refunded"),
    "Partially Refunded": t("Partially Refunded", "បានសងប្រាក់វិញមួយផ្នែក", "account.orders.pay_partially_refunded"),
  })[status] || status;
  
  const [orders, setOrders] = useState(/** @type {any[]} */ ([]));
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(/** @type {string | null} */ (null));
  const [uploadingReceipt, setUploadingReceipt] = useState(/** @type {string | null} */ (null));
  const [cancellingOrder, setCancellingOrder] = useState(/** @type {string | null} */ (null));

  useEffect(() => {
    (async () => {
      if (!user?.id) return;
      try {
        const { data, error } = await supabase
          .from('orders')
          .select('*, order_items(*), order_returns(*)')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (error) throw error;

        const mappedOrders = (data || []).map((/** @type {any} */ o) => ({
          ...o,
          total: Number(o.grand_total) || 0,
          items: o.order_items?.map((/** @type {any} */ i) => ({
            id: i.id,
            name: i.product_name,
            image: i.product_image || '', 
            size: i.selected_size,
            color: i.selected_color,
            quantity: i.quantity,
            price: Number(i.unit_price)
          })) || []
        }));

        setOrders(mappedOrders);
      } catch (e) { 
        console.error("Failed to load orders:", e); 
      }
      setLoading(false);
    })();
  }, [user]);

  const handleUploadReceipt = async (/** @type {React.ChangeEvent<HTMLInputElement>} */ e, /** @type {string} */ orderId) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setUploadingReceipt(orderId);
    try {
      // Receipts go to the private receipts bucket under the customer's own folder;
      // the order is updated through an RPC that can only attach a receipt.
      const fileExt = (file.name.split('.').pop() || '').replace(/[^a-z0-9]/gi, '').slice(0, 10).toLowerCase() || 'jpg';
      const filePath = `${user.id}/receipt_${orderId}_${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('receipts').upload(filePath, file);
      if (uploadError) throw uploadError;

      const { error: updateError } = await supabase.rpc('submit_order_receipt', {
        p_order_id: orderId,
        p_receipt_path: filePath
      });

      if (updateError) throw updateError;

      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, transaction_receipt_url: `receipts/${filePath}`, payment_status: 'Pending Verification' } : o));
      toast({ title: t("Receipt uploaded successfully. We will verify your payment shortly.", "វិក័យប័ត្រត្រូវបានបញ្ចូលដោយជោគជ័យ។", "account.orders.receipt_uploaded_successfully_we_will_ve") });
    } catch (err) {
      console.error(err);
      toast({ variant: "destructive", title: t("Upload failed.", "ការបញ្ចូលបរាជ័យ។", "account.orders.upload_failed") });
    } finally {
      setUploadingReceipt(null);
    }
  };

  const handleCancelOrder = async (/** @type {string} */ orderId) => {
    if (!window.confirm(t("Are you sure you want to cancel this order? This action cannot be undone.", "តើអ្នកពិតជាចង់លុបចោលការបញ្ជាទិញនេះមែនទេ? សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ។", "account.orders.are_you_sure_you_want_to"))) return;
    
    setCancellingOrder(orderId);
    try {
      const { error } = await supabase.rpc('customer_cancel_order', { p_order_id: orderId });
      if (error) throw error;

      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, fulfilment_status: 'Cancelled', commercial_status: 'Cancelled' } : o));
    } catch (err) {
      console.error(err);
      toast({ variant: "destructive", title: t("Failed to cancel order. Please try again or contact support.", "ការលុបចោលបរាជ័យ។", "account.orders.failed_to_cancel_order_please_try") });
    } finally {
      setCancellingOrder(null);
    }
  };

  if (loading) return <div className="py-16 flex justify-center"><Spinner /></div>;

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl tracking-[-0.04em]">{t("Order History", "ប្រវត្តិការបញ្ជាទិញ", "account.orders.order_history")}</h2>

      {orders.length === 0 ? (
        <div className="border hairline p-10 text-center">
          <p className="text-sm text-muted-foreground mb-4">{t("You have no orders yet.", "អ្នកមិនទាន់មានការបញ្ជាទិញនៅឡើយទេ។", "account.orders.you_have_no_orders_yet")}</p>
          <Link to="/shop" className="label-mono border-b border-foreground pb-1">{t("Explore the Collection", "ស្វែងរកផលិតផល", "account.orders.explore_the_collection")}</Link>
        </div>
      ) : (
        <div className="border hairline divide-y hairline">
          {orders.map((/** @type {any} */ o) => {
            const open = expanded === o.id;
            const isFailed = o.fulfilment_status === 'Failed Delivery';
            const dynamicSteps = isFailed ? ["Unconfirmed", "Picking", "Packed", "Shipped / Out for Delivery", "Failed Delivery"] : FULFILMENT_STEPS;
            const currentStepIndex = dynamicSteps.indexOf(o.fulfilment_status || "Unconfirmed");
            
            const isCancelled = o.fulfilment_status === "Cancelled" || o.commercial_status === "Cancelled";
            // Payment stage: whole order, deposit, or balance (wholesale terms, release 12)
            const pay = orderPayment(o);
            const isPaid = pay.stage === 'paid';
            const failed = o.payment_status === 'Failed';
            // A receipt can be sent while nothing is waiting for verification. A rejected receipt
            // (Failed) can be replaced; an order the customer cancelled cannot be paid.
            const receiptStep = o.payment_method === 'qr' && o.fulfilment_status !== 'Cancelled'
              && ['Unpaid', 'Failed', 'Deposit Paid'].includes(o.payment_status) && !isPaid ? pay.stage : null;
            const dueDateText = pay.dueDate ? pay.dueDate.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : null;
            const box = receiptStep === 'full' ? {
              tone: failed ? 'rose' : 'amber',
              title: failed ? t("Verification Failed", "ការផ្ទៀងផ្ទាត់បរាជ័យ", "account.orders.verification_failed") : t("Action Required", "តម្រូវឱ្យមានសកម្មភាព", "account.orders.action_required"),
              text: failed
                ? t("Your previous receipt was rejected. Please upload a valid KHQR payment receipt.", "បង្កាន់ដៃមុនរបស់អ្នកត្រូវបានបដិសេធ។ សូមបញ្ចូលបង្កាន់ដៃបង់ប្រាក់ KHQR ដែលត្រឹមត្រូវ។", "account.orders.receipt_rejected")
                : t("Your order is on hold. Please upload your KHQR bank transfer receipt.", "ការបញ្ជាទិញរបស់អ្នកកំពុងរង់ចាំ។ សូមបញ្ចូលបង្កាន់ដៃផ្ទេរប្រាក់ KHQR របស់អ្នក។", "account.orders.receipt_needed"),
              button: t("Upload Receipt Now", "បញ្ចូលបង្កាន់ដៃឥឡូវនេះ", "account.orders.upload_receipt"),
            } : receiptStep === 'deposit' ? {
              tone: failed ? 'rose' : 'amber',
              title: failed ? t("Verification Failed", "ការផ្ទៀងផ្ទាត់បរាជ័យ", "account.orders.verification_failed") : t("Pay your deposit", "បង់ប្រាក់កក់របស់អ្នក", "account.orders.deposit_needed_title"),
              text: failed
                ? t("Your deposit receipt was rejected. Please upload a valid KHQR receipt for {amount}.", "បង្កាន់ដៃប្រាក់កក់របស់អ្នកត្រូវបានបដិសេធ។ សូមបញ្ចូលបង្កាន់ដៃ KHQR ដែលត្រឹមត្រូវសម្រាប់ {amount}។", "account.orders.deposit_rejected", { amount: formatPrice(pay.deposit) })
                : t("Your order is on hold until the deposit is paid. Upload your KHQR receipt for {amount}.", "ការបញ្ជាទិញរបស់អ្នកកំពុងរង់ចាំរហូតដល់ប្រាក់កក់ត្រូវបានបង់។ សូមបញ្ចូលបង្កាន់ដៃ KHQR សម្រាប់ {amount}។", "account.orders.deposit_needed", { amount: formatPrice(pay.deposit) }),
              button: t("Upload Deposit Receipt", "បញ្ចូលបង្កាន់ដៃប្រាក់កក់", "account.orders.upload_deposit_receipt"),
            } : receiptStep === 'balance' ? {
              tone: pay.overdue ? 'rose' : pay.dueDate ? 'amber' : 'slate',
              title: pay.overdue
                ? t("Balance overdue", "ប្រាក់នៅសល់ហួសកំណត់", "account.orders.balance_overdue")
                : dueDateText
                  ? t("Balance due {date}", "ប្រាក់នៅសល់ត្រូវបង់ត្រឹម {date}", "account.orders.balance_due_date", { date: dueDateText })
                  : pay.creditDays > 0
                    ? t("Balance due {days} days after delivery", "ប្រាក់នៅសល់ត្រូវបង់ {days} ថ្ងៃបន្ទាប់ពីដឹកដល់", "account.orders.balance_due_after_delivery", { days: pay.creditDays })
                    : t("Balance due on delivery", "ប្រាក់នៅសល់ត្រូវបង់នៅពេលដឹកដល់", "account.orders.balance_due_on_delivery"),
              text: t("Upload your KHQR receipt for the balance of {amount}.", "សូមបញ្ចូលបង្កាន់ដៃ KHQR សម្រាប់ប្រាក់នៅសល់ {amount}។", "account.orders.balance_upload_text", { amount: formatPrice(pay.due) }),
              button: t("Upload Balance Receipt", "បញ្ចូលបង្កាន់ដៃប្រាក់នៅសល់", "account.orders.upload_balance_receipt"),
            } : null;
            const pendingNow = o.payment_status === 'Pending Verification';
            const rowStatus = (/** @type {boolean} */ paidPart, /** @type {boolean} */ pendingPart) => paidPart
              ? paymentLabel('Paid')
              : pendingPart ? paymentLabel('Pending Verification') : t("Due", "ត្រូវបង់", "account.orders.row_due");
            const canCancel = !isCancelled && o.payment_status === 'Unpaid' && o.fulfilment_status === 'Unconfirmed';

            return (
              <div key={o.id}>
                {/* Accordion Header */}
                <button onClick={() => setExpanded(open ? null : o.id)} className="w-full px-5 py-4 flex items-center gap-4 hover:bg-muted/40 text-left transition-colors">
                  <ChevronDown size={14} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
                  <div className="min-w-0">
                    <p className="label-mono text-[10px] font-bold text-slate-900">{o.invoice_number || 'Pending Invoice'}</p>
                    <p className="label-mono text-muted-foreground text-[9px] mt-0.5">{new Date(o.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</p>
                  </div>
                  
                  <div className="flex flex-col items-start gap-1">
                    <span className={`label-mono text-[9px] px-2 py-1 uppercase ${
                      o.fulfilment_status === "Delivered" ? "bg-emerald-600 text-white" : 
                      isFailed ? "bg-rose-100 text-rose-700" :
                      isCancelled ? "bg-red-100 text-red-700" : "bg-muted"
                    }`}>
                      {statusLabel(o.fulfilment_status || "Unconfirmed")}
                    </span>
                    <span className={`label-mono text-[8px] uppercase ${
                      isPaid ? 'text-emerald-600' : failed || pay.overdue ? 'text-rose-600' : o.payment_status === 'Deposit Paid' ? 'text-sky-700' : 'text-amber-600'
                    }`}>
                      {t("Pay: {status}", "ការបង់ប្រាក់៖ {status}", "account.orders.payment_status", { status: paymentLabel(o.payment_status || "Unpaid") })}
                    </span>
                  </div>
                  
                  <p className="font-mono text-sm ml-auto">{formatPrice(o.total || 0)}</p>
                </button>
                
                {/* Expanded Details */}
                {open && (
                  <div className="px-5 pb-8 pt-6 bg-muted/20">
                    
                    {isCancelled ? (
                      <div className="flex flex-col items-center justify-center py-6 mb-10 bg-red-50/50 border border-red-100 rounded text-red-600">
                        <XCircle size={28} className="mb-2 opacity-80" />
                        <p className="font-display font-bold uppercase tracking-wider text-sm">{t("Order Cancelled", "ការបញ្ជាទិញត្រូវបានលុបចោល", "account.orders.order_cancelled")}</p>
                      </div>
                    ) : (
                      <div className="flex w-full mb-10 overflow-x-auto pb-4 custom-scrollbar">
                        <div className="flex w-full min-w-[500px]">
                          {dynamicSteps.map((step, idx) => {
                            const isCompleted = idx <= currentStepIndex;
                            const isActive = idx === currentStepIndex;
                            const isErrorStep = step === 'Failed Delivery';
                            
                            return (
                              <div key={step} className="flex-1 flex flex-col items-center relative">
                                <div className="w-full flex items-center relative">
                                  <div className={`h-[2px] flex-1 ${idx === 0 ? "bg-transparent" : (isCompleted ? (isErrorStep ? "bg-rose-500" : "bg-foreground") : "bg-muted-foreground/20")}`} />
                                  <div className={`w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors relative z-10 ${
                                    isCompleted ? (isErrorStep ? "border-rose-500 bg-rose-500 text-white" : "border-foreground bg-foreground text-background") : "border-muted-foreground/30 bg-background text-transparent"
                                  } ${isActive ? (isErrorStep ? "ring-4 ring-rose-500/20" : "ring-4 ring-foreground/10") : ""}`}>
                                    {isCompleted && (isErrorStep ? <XCircle size={12} strokeWidth={4} /> : <Check size={12} strokeWidth={4} />)}
                                  </div>
                                  <div className={`h-[2px] flex-1 ${idx === dynamicSteps.length - 1 ? "bg-transparent" : (idx < currentStepIndex ? "bg-foreground" : "bg-muted-foreground/20")}`} />
                                </div>
                                <span className={`absolute top-8 label-mono text-[9px] uppercase text-center max-w-[80px] leading-tight ${isCompleted ? (isErrorStep ? "text-rose-600 font-bold" : "text-foreground font-bold") : "text-muted-foreground"}`}>
                                  {statusLabel(step)}
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    <div className="grid md:grid-cols-2 gap-8">
                      {/* Items Column */}
                      <div>
                        <div className="flex items-center justify-between border-b hairline pb-2 mb-4">
                          <p className="label-mono text-muted-foreground text-[9px] uppercase">{t("Order Items", "មុខទំនិញ", "account.orders.order_items")}</p>
                          {o.invoice_number && (
                            <button onClick={() => generateInvoicePDF(o, formatPrice, setting("store.logo"))} className="flex items-center gap-1.5 label-mono text-[9px] font-bold uppercase text-foreground hover:opacity-70 transition-opacity">
                              <Download size={12} /> {t("Invoice", "វិក្កយបត្រ", "account.orders.invoice")}: {o.invoice_number}
                            </button>
                          )}
                        </div>
                        
                        <div className="space-y-3">
                          {(o.items || []).map((/** @type {any} */ it, /** @type {number} */ i) => (
                            <div key={i} className="flex items-center gap-3">
                              <div className="w-10 h-12 bg-background overflow-hidden shrink-0 border hairline flex items-center justify-center">
                                {it.image ? <Image src={it.image} alt={it.name} className="w-full h-full" fittingType="fill" /> : <span className="font-display text-muted-foreground text-xs">{it.name.charAt(0)}</span>}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm truncate font-medium">{it.name}</p>
                                <p className="label-mono text-muted-foreground text-[9px]">{[formatVariantLabel(it), `×${it.quantity}`].filter(Boolean).join(" · ")}</p>
                              </div>
                              <p className="font-mono text-sm font-bold">{formatPrice(it.price * it.quantity)}</p>
                            </div>
                          ))}
                        </div>

                        {/* Credit Notes Output */}
                        {o.order_returns && o.order_returns.length > 0 && (
                          <div className="mt-6 pt-4 border-t hairline space-y-3">
                            <p className="label-mono text-red-600 text-[9px] uppercase">{t("Processed Returns & Credit Notes", "ការបង្វិលសងប្រាក់", "account.orders.processed_returns_and_credit_notes")}</p>
                            {o.order_returns.map((/** @type {any} */ ret) => (
                              <div key={ret.id} className="flex justify-between items-center bg-red-50 border border-red-100 p-2 rounded">
                                <div>
                                  <p className="text-xs font-bold text-red-800">{t("Return Processed", "ការបង្វិលត្រូវបានដំណើរការ", "account.orders.return_processed")}</p>
                                  <p className="text-[9px] text-red-600 uppercase">{t("Qty", "ចំនួន", "account.orders.qty")}: {ret.quantity}</p>
                                </div>
                                <button onClick={() => generateCreditNotePDF(o, ret, formatPrice, setting("store.logo"))} className="text-[10px] font-bold uppercase flex items-center gap-1 bg-white text-red-700 border border-red-200 px-2 py-1 rounded shadow-sm hover:bg-red-50 transition-colors">
                                  <FileMinus size={12}/> CN: {ret.credit_note_number}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Info Column */}
                      <div className="space-y-6 md:border-l hairline md:pl-8">
                        
                        {box && (
                          <div className={`border p-4 rounded-md ${TONES[box.tone].box}`}>
                            <p className={`text-xs font-bold uppercase flex items-center gap-2 mb-1 ${TONES[box.tone].title}`}>
                              {box.tone === 'slate' ? <CreditCard size={14} /> : <AlertCircle size={14} />} {box.title}
                            </p>
                            <p className={`text-[10px] mb-3 ${TONES[box.tone].text}`}>{box.text}</p>
                            <div className="relative">
                              <input type="file" accept="image/*" onChange={(e) => handleUploadReceipt(e, o.id)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" disabled={uploadingReceipt === o.id} />
                              <button disabled={uploadingReceipt === o.id} className={`w-full flex items-center justify-center gap-2 text-white text-[10px] uppercase font-bold py-2 rounded transition-colors disabled:opacity-50 ${TONES[box.tone].button}`}>
                                <UploadCloud size={14} /> {uploadingReceipt === o.id ? t("Uploading...", "កំពុងបញ្ចូល...", "account.orders.uploading") : box.button}
                              </button>
                            </div>
                          </div>
                        )}

                        {(!box || pay.terms) && (
                          <div className="bg-slate-50 border hairline p-4 rounded-md shadow-sm space-y-2">
                            <p className="label-mono text-slate-500 text-[9px] mb-2 uppercase flex items-center gap-1.5"><CreditCard size={12}/> {t("Financial Summary", "សេចក្តីសង្ខេបហិរញ្ញវត្ថុ", "account.orders.financial_summary")}</p>
                            <div className="flex justify-between text-sm"><span className="text-slate-500">{t("Invoice Total", "សរុប", "account.orders.invoice_total")}:</span><span className="font-bold text-slate-900">{formatPrice(o.total)}</span></div>
                            {pay.terms && pay.deposit > 0 && (
                              <div className="flex justify-between gap-3 text-xs text-slate-600">
                                <span>{t("Deposit ({pct}%)", "ប្រាក់កក់ ({pct}%)", "account.orders.deposit_row", { pct: Math.round(pay.depositPct * 100) })}</span>
                                <span className="text-right"><span className="font-mono">{formatPrice(pay.deposit)}</span> · {rowStatus(pay.depositPaid || isPaid, pendingNow && pay.stage === 'deposit')}</span>
                              </div>
                            )}
                            {pay.terms && (
                              <div className="flex justify-between gap-3 text-xs text-slate-600">
                                <span>{t("Balance", "ប្រាក់នៅសល់", "account.orders.balance_row")}</span>
                                <span className="text-right"><span className="font-mono">{formatPrice(pay.balance)}</span> · {rowStatus(isPaid, pendingNow && pay.stage === 'balance')}</span>
                              </div>
                            )}
                            <div className="flex justify-between text-sm text-emerald-700"><span className="font-medium">{t("Amount Paid", "ប្រាក់បានបង់", "account.orders.amount_paid")}:</span><span className="font-bold">{formatPrice(pay.paid)}</span></div>
                            <div className="flex justify-between text-sm text-rose-600 border-t hairline pt-2"><span className="font-medium">{t("Amount Due", "ប្រាក់ជំពាក់", "account.orders.amount_due")}:</span><span className="font-bold">{formatPrice(pay.due)}</span></div>
                          </div>
                        )}

                        {o.courier_name && (
                          <div className="bg-white border hairline p-4 rounded-md shadow-sm">
                            <p className="label-mono text-slate-500 text-[9px] mb-2 uppercase flex items-center gap-1.5"><Truck size={12}/> {t("Shipment Details", "ព័ត៌មាននៃការដឹកជញ្ជូន", "account.orders.shipment_details")}</p>
                            <div className="space-y-2">
                              <div className="flex justify-between items-center"><span className="text-xs text-slate-500">{t("Courier", "ភ្នាក់ងារដឹកជញ្ជូន", "account.orders.courier")}:</span><span className="text-sm font-semibold">{o.courier_name}</span></div>
                              {o.tracking_number && <div className="flex justify-between items-center border-t border-slate-100 pt-2"><span className="text-xs text-slate-500">{t("Tracking No", "លេខតាមដាន", "account.orders.tracking_no")}:</span><span className="text-sm font-mono bg-slate-50 px-2 py-0.5 rounded">{o.tracking_number}</span></div>}
                            </div>
                          </div>
                        )}

                        {o.delivery_proof_url && (
                          <div>
                            <p className="label-mono text-foreground text-[9px] mb-2 uppercase flex items-center gap-1.5"><Camera size={12}/> {t("Delivery Proof", "ភស្តុតាងនៃការដឹកជញ្ជូន", "account.orders.delivery_proof")}</p>
                            <a href={o.delivery_proof_url} target="_blank" rel="noreferrer" className="block border hairline p-1 bg-background hover:opacity-80 transition-opacity max-w-[200px]">
                              <img src={o.delivery_proof_url} alt={t("Delivery proof photo", "រូបថតភស្តុតាងការដឹកជញ្ជូន", "account.orders.delivery_proof_alt")} className="w-full h-auto" />
                            </a>
                          </div>
                        )}

                        <div>
                          <p className="label-mono text-muted-foreground text-[9px] mb-2 uppercase">{t("Shipped to", "ដឹកជញ្ជូនទៅកាន់", "account.orders.shipped_to")}</p>
                          <p className="text-sm font-mono text-foreground font-bold">
                            {o.shipping_address?.name} <span className="text-muted-foreground ml-2 font-normal">({o.shipping_address?.phone})</span>
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">{o.shipping_address?.address}</p>
                          <p className="text-sm text-muted-foreground">{o.shipping_address?.province}</p>
                        </div>
                        
                        {/* CUSTOMER CANCELLATION ACTION */}
                        {canCancel && (
                          <div className="pt-4 border-t hairline mt-4">
                            <button
                              onClick={() => handleCancelOrder(o.id)}
                              disabled={cancellingOrder === o.id}
                              className="w-full flex items-center justify-center gap-2 text-rose-600 border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[10px] uppercase font-bold py-2 rounded transition-colors disabled:opacity-50"
                            >
                              <XCircle size={14} />
                              {cancellingOrder === o.id ? t("Cancelling...", "កំពុងលុបចោល...", "account.orders.cancelling") : t("Cancel Order", "លុបចោលការបញ្ជាទិញ", "account.orders.cancel_order")}
                            </button>
                            <p className="text-[9px] text-center text-muted-foreground mt-2 leading-tight">
                              {t("You can only cancel orders that are unpaid and unconfirmed.", "អ្នកអាចលុបចោលបានតែការបញ្ជាទិញដែលមិនទាន់បានបង់ប្រាក់និងមិនទាន់បញ្ជាក់ប៉ុណ្ណោះ។", "account.orders.you_can_only_cancel_orders_that")}
                            </p>
                          </div>
                        )}

                      </div>
                    </div>

                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
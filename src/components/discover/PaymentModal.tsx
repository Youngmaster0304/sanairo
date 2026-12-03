import React from 'react';
import { CreditCard, CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { Button } from '../ui/Button';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  courseTitle: string;
  price: number;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  courseTitle,
  price,
}) => {
  const [isProcessing, setIsProcessing] = React.useState(false);

  const handlePay = () => {
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      onSuccess();
    }, 1500); // Simulate network delay
  };

  return (
    <BottomSheetModal isOpen={isOpen} onClose={onClose} title="Secure Checkout">
      <div className="space-y-6">
        <div className="bg-[#1A1A1A] p-4 rounded-xl border border-white/5">
          <h4 className="text-sm font-semibold text-[#F5F5F5]">{courseTitle}</h4>
          <div className="flex justify-between items-center mt-2">
            <span className="text-xs text-[#9A9A9A]">Full Lifetime Access</span>
            <span className="text-lg font-bold text-[#F5B700]">₹{price}</span>
          </div>
        </div>

        <div className="space-y-3">
          <label className="text-xs font-semibold text-[#F5F5F5]">Payment Method</label>
          <div className="border border-[#F5B700] bg-[#F5B700]/10 p-3 rounded-xl flex items-center justify-between cursor-pointer">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-[#F5B700] rounded-lg">
                <CreditCard className="w-5 h-5 text-black" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#F5F5F5]">UPI / Credit Card</p>
                <p className="text-[10px] text-[#9A9A9A]">Google Pay, PhonePe, Visa, Mastercard</p>
              </div>
            </div>
            <CheckCircle2 className="w-5 h-5 text-[#F5B700]" />
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#9A9A9A] font-mono">
          <ShieldCheck className="w-4 h-4 text-green-400" />
          <span>256-bit Secure Encryption</span>
        </div>

        <Button
          variant="gold"
          size="lg"
          className="w-full relative overflow-hidden"
          onClick={handlePay}
          disabled={isProcessing}
        >
          {isProcessing ? (
            <span className="animate-pulse">Processing...</span>
          ) : (
            <span>Pay ₹{price} & Unlock</span>
          )}
        </Button>
      </div>
    </BottomSheetModal>
  );
};

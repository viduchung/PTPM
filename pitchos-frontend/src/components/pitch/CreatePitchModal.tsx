"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input, Select } from "@/components/ui/Input";
import { createPitch } from "@/lib/services/pitches";
import { ApiClientError } from "@/lib/apiClient";
import { useToast } from "@/context/ToastContext";
import type { PitchType } from "@/lib/types";

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function CreatePitchModal({ open, onClose, onCreated }: Props) {
  const { success, error } = useToast();
  const [form, setForm] = useState({
    name: "",
    pitchType: "san_5" as PitchType,
    pricePerHour: "",
    address: "",
    thumbnailUrl: "",
    googleMapUrl: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const setField = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Vui lòng nhập tên sân";
    if (!form.address.trim()) e.address = "Vui lòng nhập địa chỉ";
    if (!form.pricePerHour || Number(form.pricePerHour) <= 0) e.pricePerHour = "Giá phải lớn hơn 0";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSubmitting(true);
    try {
      await createPitch({
        name: form.name.trim(),
        pitchType: form.pitchType,
        pricePerHour: Number(form.pricePerHour),
        address: form.address.trim(),
        thumbnailUrl: form.thumbnailUrl.trim() || undefined,
        googleMapUrl: form.googleMapUrl.trim() || undefined,
      });
      success("Đăng sân thành công!");
      onCreated();
    } catch (err) {
      error(err instanceof ApiClientError ? err.message : "Không thể đăng sân.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Đăng sân mới"
      description="Sân mới mặc định ở trạng thái Đang hoạt động."
      widthClassName="max-w-xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Hủy bỏ
          </Button>
          <Button onClick={handleSubmit} loading={submitting}>
            Đăng sân
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          label="Tên sân"
          required
          value={form.name}
          onChange={(e) => setField("name", e.target.value)}
          error={errors.name}
          placeholder="VD: Sân bóng Hàng Đẫy VIP"
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select label="Loại sân" value={form.pitchType} onChange={(e) => setField("pitchType", e.target.value)}>
            <option value="san_5">Sân 5 người</option>
            <option value="san_7">Sân 7 người</option>
            <option value="san_10">Sân 10 người</option>
          </Select>
          <Input
            label="Đơn giá (VND/giờ)"
            type="number"
            required
            value={form.pricePerHour}
            onChange={(e) => setField("pricePerHour", e.target.value)}
            error={errors.pricePerHour}
            placeholder="300000"
          />
        </div>
        <Input
          label="Địa chỉ"
          required
          value={form.address}
          onChange={(e) => setField("address", e.target.value)}
          error={errors.address}
          placeholder="Số 9 Trịnh Hoài Đức, Đống Đa, Hà Nội"
        />
        <Input
          label="URL ảnh đại diện (không bắt buộc)"
          value={form.thumbnailUrl}
          onChange={(e) => setField("thumbnailUrl", e.target.value)}
          placeholder="https://..."
        />
        <Input
          label="Link Google Maps (không bắt buộc)"
          value={form.googleMapUrl}
          onChange={(e) => setField("googleMapUrl", e.target.value)}
          placeholder="https://maps.google.com/?q=..."
        />
      </div>
    </Dialog>
  );
}

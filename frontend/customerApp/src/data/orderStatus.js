// Backend bilan bir xil holat kalitlari (apps/orders/models.py Order.Status).
export const STATUS_LABEL = {
  placed: "Yangi buyurtma",
  accepted: "Kuryer tayinlandi",
  on_the_way: "Yo'lda",
  delivered: "Yetkazib berildi",
  cancelled: "Bekor qilindi",
};

export const STATUS_STAGES = ["placed", "accepted", "on_the_way", "delivered"];

export const isFinalStatus = (status) => status === "delivered" || status === "cancelled";

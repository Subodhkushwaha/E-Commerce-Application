package com.app.ecom.Application.DTO;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class PaymentOrderResponse {
    private String razorpayOrderId;
    private BigDecimal amount;
    private long amountInPaise;
    private String currency;
    private String keyId;
    private boolean demoMode;
}

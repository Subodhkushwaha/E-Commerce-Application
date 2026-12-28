package com.app.ecom.Application.Service;

import com.app.ecom.Application.DTO.OrderResponse;
import com.app.ecom.Application.DTO.PaymentOrderResponse;
import com.app.ecom.Application.DTO.PaymentVerifyRequest;
import com.app.ecom.Application.Modal.CartItem;
import com.app.ecom.Application.Modal.Product;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PaymentService {

    private final CartService cartService;
    private final OrderService orderService;
    private final ObjectMapper objectMapper;

    @Value("${razorpay.key.id:rzp_test_YOUR_KEY_ID}")
    private String keyId;

    @Value("${razorpay.key.secret:YOUR_KEY_SECRET}")
    private String keySecret;

    private boolean isDemoMode() {
        return keyId == null || keyId.isBlank() || keyId.contains("YOUR_KEY")
                || keySecret == null || keySecret.isBlank() || keySecret.contains("YOUR_KEY");
    }

    public Optional<PaymentOrderResponse> createPaymentOrder(String userIdStr) {
        List<CartItem> cartItems = cartService.getCart(userIdStr);
        if (cartItems.isEmpty()) {
            return Optional.empty();
        }

        BigDecimal totalAmount = BigDecimal.ZERO;
        for (CartItem item : cartItems) {
            Product product = item.getProduct();
            int qty = (item.getQuantity() != null && item.getQuantity() > 0) ? item.getQuantity() : 0;
            if (product == null || !product.isActive() || qty <= 0) {
                return Optional.empty();
            }
            int stock = (product.getStockQuantity() != null) ? product.getStockQuantity() : 0;
            if (stock < qty) {
                return Optional.empty();
            }
            BigDecimal unitPrice = (product.getPrice() != null) ? product.getPrice() : BigDecimal.ZERO;
            totalAmount = totalAmount.add(unitPrice.multiply(BigDecimal.valueOf(qty)));
        }

        long amountInPaise = totalAmount.multiply(BigDecimal.valueOf(100)).longValue();
        if (amountInPaise <= 0) {
            return Optional.empty();
        }

        if (isDemoMode()) {
            String demoOrderId = "order_demo_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
            return Optional.of(new PaymentOrderResponse(
                    demoOrderId,
                    totalAmount,
                    amountInPaise,
                    "INR",
                    "rzp_test_demo",
                    true
            ));
        }

        try {
            String auth = Base64.getEncoder().encodeToString((keyId + ":" + keySecret).getBytes(StandardCharsets.UTF_8));
            String body = objectMapper.writeValueAsString(Map.of(
                    "amount", amountInPaise,
                    "currency", "INR",
                    "receipt", "rcpt_" + System.currentTimeMillis()
            ));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.razorpay.com/v1/orders"))
                    .header("Authorization", "Basic " + auth)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();

            HttpResponse<String> response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                return Optional.empty();
            }

            JsonNode json = objectMapper.readTree(response.body());
            String rzpOrderId = json.get("id").asText();
            return Optional.of(new PaymentOrderResponse(
                    rzpOrderId,
                    totalAmount,
                    amountInPaise,
                    "INR",
                    keyId,
                    false
            ));
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    public Optional<OrderResponse> verifyAndPlaceOrder(String userIdStr, PaymentVerifyRequest request) {
        if (request == null) {
            return Optional.empty();
        }

        if (request.isDemoMode() && isDemoMode()) {
            return orderService.createOrder(userIdStr);
        }

        if (request.getRazorpayOrderId() == null || request.getRazorpayPaymentId() == null || request.getRazorpaySignature() == null) {
            return Optional.empty();
        }

        if (!verifySignature(request.getRazorpayOrderId(), request.getRazorpayPaymentId(), request.getRazorpaySignature())) {
            return Optional.empty();
        }

        return orderService.createOrder(userIdStr);
    }

    private boolean verifySignature(String orderId, String paymentId, String providedSignature) {
        try {
            String payload = orderId + "|" + paymentId;
            Mac sha256Hmac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKey = new SecretKeySpec(keySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            sha256Hmac.init(secretKey);
            byte[] hash = sha256Hmac.doFinal(payload.getBytes(StandardCharsets.UTF_8));

            StringBuilder hex = new StringBuilder(hash.length * 2);
            for (byte b : hash) {
                hex.append(String.format("%02x", b));
            }
            return MessageDigest.isEqual(
                    hex.toString().getBytes(StandardCharsets.UTF_8),
                    providedSignature.getBytes(StandardCharsets.UTF_8)
            );
        } catch (Exception e) {
            return false;
        }
    }
}

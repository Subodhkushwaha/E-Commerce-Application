package com.app.ecom.Application.Controller;

import com.app.ecom.Application.DTO.OrderResponse;
import com.app.ecom.Application.DTO.PaymentOrderResponse;
import com.app.ecom.Application.DTO.PaymentVerifyRequest;
import com.app.ecom.Application.Service.PaymentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/payment")
@CrossOrigin(origins = "*")
public class PaymentController {

    private final PaymentService paymentService;

    @PostMapping("/create-order")
    public ResponseEntity<?> createPaymentOrder(@RequestHeader("X-User-ID") String userId) {
        return paymentService.createPaymentOrder(userId)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.badRequest()
                        .body(Map.of("message", "Cart is empty, user not found, or product out of stock.")));
    }

    @PostMapping("/verify")
    public ResponseEntity<?> verifyPayment(
            @RequestHeader("X-User-ID") String userId,
            @RequestBody PaymentVerifyRequest request) {
        return paymentService.verifyAndPlaceOrder(userId, request)
                .<ResponseEntity<?>>map(order -> new ResponseEntity<>(order, HttpStatus.CREATED))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "Payment verification failed or item out of stock.")));
    }
}

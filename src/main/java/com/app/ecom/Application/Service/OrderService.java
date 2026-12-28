package com.app.ecom.Application.Service;

import com.app.ecom.Application.DTO.OrderItemDTO;
import com.app.ecom.Application.DTO.OrderResponse;
import com.app.ecom.Application.Enum.OrderStatus;
import com.app.ecom.Application.Modal.CartItem;
import com.app.ecom.Application.Modal.Order;
import com.app.ecom.Application.Modal.OrderItem;
import com.app.ecom.Application.Modal.Product;
import com.app.ecom.Application.Modal.User;
import com.app.ecom.Application.Repository.OrderRepository;
import com.app.ecom.Application.Repository.ProductRepository;
import com.app.ecom.Application.Repository.UserRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final CartService cartService;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;

    private Long parseUserId(String userIdStr) {
        if (userIdStr == null || userIdStr.trim().isEmpty() || "null".equalsIgnoreCase(userIdStr.trim())) {
            return null;
        }
        try {
            return Long.valueOf(userIdStr.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    @Transactional
    public Optional<OrderResponse> createOrder(String userIdStr) {
        Long userId = parseUserId(userIdStr);
        if (userId == null) {
            return Optional.empty();
        }

        List<CartItem> cartItems = cartService.getCart(userIdStr);
        if (cartItems.isEmpty()) {
            return Optional.empty();
        }

        Optional<User> userOptional = userRepository.findById(userId);
        if (userOptional.isEmpty()) {
            return Optional.empty();
        }
        User user = userOptional.get();

        Order order = new Order();
        order.setUser(user);
        order.setStatus(OrderStatus.CONFIRMED);

        BigDecimal totalPrice = BigDecimal.ZERO;
        List<OrderItem> orderItems = new ArrayList<>();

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

            product.setStockQuantity(stock - qty);
            productRepository.save(product);

            BigDecimal unitPrice = (product.getPrice() != null) ? product.getPrice() : BigDecimal.ZERO;
            totalPrice = totalPrice.add(unitPrice.multiply(BigDecimal.valueOf(qty)));
            orderItems.add(new OrderItem(null, product, qty, unitPrice, order));
        }

        order.setTotalAmount(totalPrice);
        order.setItems(orderItems);
        Order savedOrder = orderRepository.save(order);

        // Clear cart after placing order
        cartService.clearCart(userIdStr);

        return Optional.of(mapToOrderResponse(savedOrder));
    }

    public List<OrderResponse> getOrders(String userIdStr) {
        Long userId = parseUserId(userIdStr);
        if (userId == null) {
            return List.of();
        }

        Optional<User> userOptional = userRepository.findById(userId);
        if (userOptional.isEmpty()) {
            return List.of();
        }
        User user = userOptional.get();
        return orderRepository.findAll().stream()
                .filter(order -> order.getUser() != null && order.getUser().getId().equals(user.getId()))
                .map(this::mapToOrderResponse)
                .toList();
    }

    private OrderResponse mapToOrderResponse(Order order) {
        List<OrderItemDTO> itemDTOs = (order.getItems() != null) ? order.getItems().stream()
                .map(orderItem -> {
                    BigDecimal unitPrice = (orderItem.getPrice() != null) ? orderItem.getPrice() : BigDecimal.ZERO;
                    int qty = (orderItem.getQuantity() != null) ? orderItem.getQuantity() : 1;
                    Long productId = (orderItem.getProduct() != null) ? orderItem.getProduct().getId() : null;
                    String productName = (orderItem.getProduct() != null) ? orderItem.getProduct().getName() : "";
                    String imageUrl = (orderItem.getProduct() != null) ? orderItem.getProduct().getImageUrl() : "";
                    return new OrderItemDTO(
                            orderItem.getId(),
                            productId,
                            qty,
                            unitPrice,
                            unitPrice.multiply(new BigDecimal(qty)),
                            productName,
                            imageUrl
                    );
                })
                .toList() : List.of();

        return new OrderResponse(
                order.getId(),
                order.getTotalAmount() != null ? order.getTotalAmount() : BigDecimal.ZERO,
                order.getStatus(),
                itemDTOs,
                order.getCreatedAt()
        );
    }
}

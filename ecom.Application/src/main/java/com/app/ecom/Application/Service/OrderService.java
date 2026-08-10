package com.app.ecom.Application.Service;

import com.app.ecom.Application.DTO.OrderItemDTO;
import com.app.ecom.Application.DTO.OrderResponse;
import com.app.ecom.Application.Enum.OrderStatus;
import com.app.ecom.Application.Modal.CartItem;
import com.app.ecom.Application.Modal.Order;
import com.app.ecom.Application.Modal.OrderItem;
import com.app.ecom.Application.Modal.User;
import com.app.ecom.Application.Repository.OrderRepository;
import com.app.ecom.Application.Repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final CartService cartService;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;

    // ==============================
    // PARSE USER ID
    // ==============================

    private Long parseUserId(String userIdStr) {

        if (userIdStr == null
                || userIdStr.trim().isEmpty()
                || "null".equalsIgnoreCase(userIdStr.trim())) {

            return null;
        }

        try {
            return Long.valueOf(userIdStr.trim());

        } catch (NumberFormatException e) {

            return null;
        }
    }

    // ==============================
    // CREATE ORDER
    // ==============================

    public Optional<OrderResponse> createOrder(String userIdStr) {

        Long userId = parseUserId(userIdStr);

        if (userId == null) {
            return Optional.empty();
        }

        // Get cart items
        List<CartItem> cartItems = cartService.getCart(userIdStr);

        if (cartItems.isEmpty()) {
            return Optional.empty();
        }

        // Find user
        Optional<User> userOptional = userRepository.findById(userId);

        if (userOptional.isEmpty()) {
            return Optional.empty();
        }

        User user = userOptional.get();

        // Calculate total price
        BigDecimal totalPrice = cartItems.stream()
                .map(item ->
                        item.getPrice() != null
                                ? item.getPrice()
                                : BigDecimal.ZERO
                )
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // Create Order
        Order order = new Order();

        order.setUser(user);
        order.setStatus(OrderStatus.CONFIRMED);
        order.setTotalAmount(totalPrice);

        // Create Order Items
        List<OrderItem> orderItems = cartItems.stream()
                .map(item -> new OrderItem(
                        null,
                        item.getProduct(),
                        item.getQuantity(),
                        item.getPrice() != null
                                ? item.getPrice()
                                : BigDecimal.ZERO,
                        order
                ))
                .toList();

        order.setItems(orderItems);

        // Save Order
        Order savedOrder = orderRepository.save(order);

        // Clear cart after placing order
        cartService.clearCart(userIdStr);

        return Optional.of(mapToOrderResponse(savedOrder));
    }

    // ==============================
    // GET ORDERS
    // ==============================

    public List<OrderResponse> getOrders(String userIdStr) {

        Long userId = parseUserId(userIdStr);

        if (userId == null) {
            return List.of();
        }

        // Find user
        Optional<User> userOptional = userRepository.findById(userId);

        if (userOptional.isEmpty()) {
            return List.of();
        }

        User user = userOptional.get();

        // Get user's orders
        return orderRepository.findAll()
                .stream()
                .filter(order ->
                        order.getUser() != null
                                && order.getUser().getId().equals(user.getId())
                )
                .map(this::mapToOrderResponse)
                .toList();
    }

    // ==============================
    // MAP ORDER TO RESPONSE
    // ==============================

    private OrderResponse mapToOrderResponse(Order order) {

        List<OrderItemDTO> itemDTOs =
                (order.getItems() != null)
                        ? order.getItems()
                        .stream()
                        .map(orderItem -> {

                            // Unit price
                            BigDecimal unitPrice =
                                    orderItem.getPrice() != null
                                            ? orderItem.getPrice()
                                            : BigDecimal.ZERO;

                            // Quantity
                            int qty =
                                    orderItem.getQuantity() != null
                                            ? orderItem.getQuantity()
                                            : 1;

                            // Product ID
                            Long productId =
                                    orderItem.getProduct() != null
                                            ? orderItem.getProduct().getId()
                                            : null;

                            // Product name
                            String productName =
                                    orderItem.getProduct() != null
                                            ? orderItem.getProduct().getName()
                                            : null;

                            // Product image URL
                            String imageUrl =
                                    orderItem.getProduct() != null
                                            ? orderItem.getProduct().getImageUrl()
                                            : null;

                            // Create DTO
                            return new OrderItemDTO(
                                    orderItem.getId(),
                                    productId,
                                    qty,
                                    unitPrice,
                                    unitPrice.multiply(
                                            new BigDecimal(qty)
                                    ),
                                    productName,
                                    imageUrl
                            );
                        })
                        .toList()
                        : List.of();

        // Return Order Response
        return new OrderResponse(
                order.getId(),
                order.getTotalAmount() != null
                        ? order.getTotalAmount()
                        : BigDecimal.ZERO,
                order.getStatus(),
                itemDTOs,
                order.getCreatedAt()
        );
    }
}
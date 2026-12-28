package com.app.ecom.Application.Service;

import com.app.ecom.Application.DTO.CartItemRequest;
import com.app.ecom.Application.Modal.CartItem;
import com.app.ecom.Application.Modal.Product;
import com.app.ecom.Application.Modal.User;
import com.app.ecom.Application.Repository.CartItemRepository;
import com.app.ecom.Application.Repository.ProductRepository;
import com.app.ecom.Application.Repository.UserRepository;
import jakarta.transaction.Transactional;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Service
@Transactional
@AllArgsConstructor
public class CartService {

    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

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

    public boolean addToCart(String userIdStr, CartItemRequest request) {
        if (request == null || request.getProductId() == null || request.getQuantity() == null || request.getQuantity() <= 0) {
            return false;
        }

        Long userId = parseUserId(userIdStr);
        if (userId == null) {
            return false;
        }

        Optional<Product> productOpt = productRepository.findById(request.getProductId());
        if (productOpt.isEmpty()) {
            return false;
        }

        Product product = productOpt.get();
        if (!product.isActive()) {
            return false;
        }
        int stock = (product.getStockQuantity() != null) ? product.getStockQuantity() : 0;

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) {
            return false;
        }

        User user = userOpt.get();
        CartItem existingCartItem = cartItemRepository.findByUserAndProduct(user, product);
        int existingQty = (existingCartItem != null && existingCartItem.getQuantity() != null)
                ? existingCartItem.getQuantity()
                : 0;
        int newQty = existingQty + request.getQuantity();
        if (stock < newQty) {
            return false;
        }

        BigDecimal unitPrice = (product.getPrice() != null) ? product.getPrice() : BigDecimal.ZERO;

        if (existingCartItem != null) {
            existingCartItem.setQuantity(newQty);
            existingCartItem.setPrice(unitPrice.multiply(BigDecimal.valueOf(newQty)));
            cartItemRepository.save(existingCartItem);
        } else {
            CartItem cartItem = new CartItem();
            cartItem.setUser(user);
            cartItem.setProduct(product);
            cartItem.setQuantity(newQty);
            cartItem.setPrice(unitPrice.multiply(BigDecimal.valueOf(newQty)));
            cartItemRepository.save(cartItem);
        }
        return true;
    }

    public boolean deleteItemFromCart(String userIdStr, Long productId) {
        Long userId = parseUserId(userIdStr);
        if (userId == null || productId == null) {
            return false;
        }

        Optional<Product> productOpt = productRepository.findById(productId);
        Optional<User> userOpt = userRepository.findById(userId);

        if (productOpt.isPresent() && userOpt.isPresent()) {
            CartItem existing = cartItemRepository.findByUserAndProduct(userOpt.get(), productOpt.get());
            if (existing == null) {
                return false;
            }
            cartItemRepository.deleteByUserAndProduct(userOpt.get(), productOpt.get());
            return true;
        }
        return false;
    }

    public List<CartItem> getCart(String userIdStr) {
        Long userId = parseUserId(userIdStr);
        if (userId == null) {
            return List.of();
        }

        return userRepository.findById(userId)
                .map(cartItemRepository::findByUser)
                .orElseGet(List::of);
    }

    public void clearCart(String userIdStr) {
        Long userId = parseUserId(userIdStr);
        if (userId != null) {
            userRepository.findById(userId).ifPresent(cartItemRepository::deleteByUser);
        }
    }
}

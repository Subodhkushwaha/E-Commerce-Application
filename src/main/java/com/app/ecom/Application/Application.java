package com.app.ecom.Application;

import com.app.ecom.Application.Enum.UserRole;
import com.app.ecom.Application.Modal.User;
import com.app.ecom.Application.Repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.web.bind.annotation.CrossOrigin;

import java.util.List;

@SpringBootApplication
@CrossOrigin(origins = "*")
public class Application {

	public static void main(String[] args) {
		SpringApplication.run(Application.class, args);
	}

	@Bean
	public CommandLineRunner dbSeeder(UserRepository userRepository, com.app.ecom.Application.Repository.ProductRepository productRepository) {
		return args -> {
			System.out.println("====== DATABASE SEEDER STARTING ======");

			// 1. Seed default admin if not exists
			String adminEmail = "admin@example.com";
			List<User> adminUsers = userRepository.findAllByEmail(adminEmail);
			if (adminUsers.isEmpty()) {
				User admin = new User();
				admin.setFirstName("Admin");
				admin.setLastName("User");
				admin.setEmail(adminEmail);
				admin.setPassword("admin123");
				admin.setPhone("9999999999");
				admin.setRole(UserRole.ADMIN);
				userRepository.save(admin);
				System.out.println("Seeded default admin user: " + adminEmail + " / admin123");
			} else {
				User admin = adminUsers.get(0);
				boolean modified = false;
				if (admin.getRole() != UserRole.ADMIN) {
					admin.setRole(UserRole.ADMIN);
					modified = true;
				}
				if (admin.getPassword() != null && (admin.getPassword().startsWith("$2a$") || !admin.getPassword().equals("admin123"))) {
					admin.setPassword("admin123");
					modified = true;
				}
				if (modified) {
					userRepository.save(admin);
					System.out.println("Reset password and/or role for default admin user: " + adminEmail);
				}

				// Clean up duplicate admin users to prevent non-unique query errors
				if (adminUsers.size() > 1) {
					for (int i = 1; i < adminUsers.size(); i++) {
						userRepository.delete(adminUsers.get(i));
					}
					System.out.println("Cleaned up " + (adminUsers.size() - 1) + " duplicate admin users.");
				}
			}

			// 2. Seed default products if empty
			if (productRepository.count() == 0) {
				com.app.ecom.Application.Modal.Product p1 = new com.app.ecom.Application.Modal.Product();
				p1.setName("Smartphone");
				p1.setDescription("Latest flagship smartphone with advanced cameras.");
				p1.setPrice(java.math.BigDecimal.valueOf(49999.00));
				p1.setStockQuantity(50);
				p1.setCategory("Electronics");
				p1.setActive(true);
				p1.setImageUrl("https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=500&auto=format&fit=crop&q=60");
				productRepository.save(p1);

				com.app.ecom.Application.Modal.Product p2 = new com.app.ecom.Application.Modal.Product();
				p2.setName("Laptop");
				p2.setDescription("High-performance laptop for work and gaming.");
				p2.setPrice(java.math.BigDecimal.valueOf(84999.00));
				p2.setStockQuantity(20);
				p2.setCategory("Electronics");
				p2.setActive(true);
				p2.setImageUrl("https://images.unsplash.com/photo-1496181130204-755241524eab?w=500&auto=format&fit=crop&q=60");
				productRepository.save(p2);

				System.out.println("Seeded default products.");
			}

			System.out.println("====== DATABASE SEEDER COMPLETED ======");
		};
	}
}
